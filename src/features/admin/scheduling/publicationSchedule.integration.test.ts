import { randomUUID } from 'node:crypto'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { PrismaClient } from '@/generated/prisma'
import { newSpecialCard, newSpecialProject, type SpecialProject } from '@/entities/post/specialProject'

const databaseUrl = process.env.PHL_SCHEDULER_TEST_DATABASE_URL
const describeDatabase = databaseUrl ? describe : describe.skip
const postIds: string[] = []
const now = new Date('2026-12-07T13:00:00.000Z')
const due = new Date('2026-12-07T12:00:00.000Z')

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('next-auth', () => ({ getServerSession: async () => ({ user: {} }) }))
vi.mock('@/lib/auth', () => ({ authOptions: {} }))
vi.mock('@/shared/lib/prisma', async () => {
  const url = new URL(process.env.PHL_SCHEDULER_TEST_DATABASE_URL ?? '')
  if (url.hostname !== '127.0.0.1' || url.pathname !== '/phl_schedule_test') {
    throw new Error('Tests require an isolated phl_schedule_test database on 127.0.0.1')
  }
  const { PrismaClient } = await import('@/generated/prisma')
  const { PrismaPg } = await import('@prisma/adapter-pg')
  return { prisma: new PrismaClient({ adapter: new PrismaPg({ connectionString: url.href }) }) }
})

describeDatabase('scheduled publication on PostgreSQL', () => {
  let prisma: PrismaClient
  let scheduler: typeof import('./publicationSchedule')
  let run: typeof import('./runScheduledPublications').runScheduledPublications
  let retry: typeof import('@/features/admin/actions/managePublicationSchedule').retryChannelDelivery
  let attach: typeof import('@/features/admin/actions/savePostSocialLink').savePostSocialLink
  let telegramId: string
  let vkId: string

  beforeAll(async () => {
    ({ prisma } = await import('@/shared/lib/prisma'))
    scheduler = await import('./publicationSchedule')
    run = (await import('./runScheduledPublications')).runScheduledPublications
    retry = (await import('@/features/admin/actions/managePublicationSchedule')).retryChannelDelivery
    attach = (await import('@/features/admin/actions/savePostSocialLink')).savePostSocialLink
    const telegram = await prisma.social.create({
      data: { name: 'Telegram test', slug: 'telegram', crossPostingEnabled: true, apiToken: 'test-bot', config: { channelId: '@test' } },
    })
    telegramId = telegram.id
    vkId = (await prisma.social.create({
      data: { name: 'VK test', slug: 'vk', crossPostingEnabled: true, apiToken: 'test-vk', config: { groupId: '23', groupSlug: 'test' } },
    })).id
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  afterAll(async () => {
    if (!prisma) return
    try {
      await prisma.post.deleteMany({ where: { id: { in: postIds } } })
      await prisma.social.deleteMany({ where: { id: { in: [telegramId, vkId].filter(Boolean) } } })
    } finally {
      await prisma.$disconnect()
    }
  })

  async function createPost(status: 'DRAFT' | 'SCHEDULED' = 'DRAFT') {
    const post = await prisma.post.create({
      data: { title: 'Тестовый выпуск', slug: `schedule-test-${randomUUID()}`, body: { blocks: [] }, status, scheduledAt: status === 'SCHEDULED' ? due : null },
    })
    postIds.push(post.id)
    return post
  }

  it('saves and schedules specials without removing media still used by a card', async () => {
    const { createDraft } = await import('@/features/admin/actions/createDraft')
    const { saveDraft } = await import('@/features/admin/actions/saveDraft')
    const { updatePublished } = await import('@/features/admin/actions/updatePublished')
    const { getPostBySlug, getRecentPosts } = await import('@/entities/post/queries')
    const id = await createDraft('SPECIAL')
    postIds.push(id)
    const key = `test/${randomUUID()}.jpg`
    const file = await prisma.mediaFile.create({ data: { key, filename: 'cover.jpg', size: 2, type: 'IMAGE' } })
    const slug = `special-${randomUUID()}`
    const body: SpecialProject = {
      ...newSpecialProject(),
      chapters: [{ id: 'cinema', title: 'Кино', blocks: [{ type: 'card', items: [{ ...newSpecialCard(), title: 'Фильм', imageKey: key }] }] }],
    }
    try {
      await expect(scheduler.schedulePublication(id, due, [])).rejects.toThrow('название')
      expect((await prisma.post.findUniqueOrThrow({ where: { id } })).status).toBe('DRAFT')
      expect(await saveDraft(id, { title: 'TOP', slug, coverImageKey: key, body })).toMatchObject({ success: true })
      expect(await saveDraft(id, { coverImageKey: null })).toMatchObject({ success: true })
      expect(await prisma.mediaFile.findUnique({ where: { id: file.id }, select: { posts: { select: { id: true } } } }))
        .toEqual({ posts: [{ id }] })
      expect(await scheduler.schedulePublication(id, due, [])).toBe(true)
      expect(await scheduler.publishOnSite(id, now, due)).toMatchObject({ slug })
      expect(await getPostBySlug(slug)).toMatchObject({ specialProject: body })
      expect((await getRecentPosts(50)).some(post => post.slug === slug)).toBe(false)
      expect(await updatePublished(id, { body: newSpecialProject() })).toMatchObject({ success: false })
      expect(await getPostBySlug(slug)).toMatchObject({ specialProject: body })
    } finally {
      await prisma.post.delete({ where: { id } })
      await prisma.mediaFile.delete({ where: { id: file.id } })
    }
  })

  it('publishes the article first and sends exactly one Telegram message under concurrent ticks', async () => {
    const post = await createPost()
    await prisma.post.update({
      where: { id: post.id },
      data: { body: { blocks: [
        { type: 'photo', s3Key: 'https://test.example/first.jpg' },
        { type: 'photoGrid', photos: [
          { s3Key: 'media/second.jpg' },
          { s3Key: 'https://example-user@example.test/not-public.jpg' },
        ] },
      ] } },
    })
    vi.stubEnv('S3_ENDPOINT', 'assets.test.example')
    vi.stubEnv('S3_BUCKET', 'phlart')
    expect(await scheduler.schedulePublication(post.id, due, ['telegram'])).toBe(true)
    const fetch = vi.fn(async (url: string, input: RequestInit) => {
      const current = await prisma.post.findUniqueOrThrow({ where: { id: post.id } })
      expect(current.status).toBe('PUBLISHED')
      expect(url).toMatch(/\/sendMediaGroup$/)
      expect(JSON.parse(String(input.body)).media.map((item: { media: string }) => item.media)).toEqual([
        'https://test.example/first.jpg', 'https://assets.test.example/phlart/media/second.jpg',
      ])
      return Response.json({
        ok: true, result: [
          { message_id: 42, chat: { id: -1001, type: 'channel', username: 'test' } },
          { message_id: 43, chat: { id: -1001, type: 'channel', username: 'test' } },
        ],
      })
    })
    vi.stubGlobal('fetch', fetch)

    await Promise.all([run(now), run(now), run(now)])
    await run(now)

    expect(fetch).toHaveBeenCalledTimes(1)
    const current = await prisma.post.findUniqueOrThrow({
      where: { id: post.id },
      include: { publicationSchedule: true, publicationDeliveries: true, socialLinks: true },
    })
    expect(current).toMatchObject({
      status: 'PUBLISHED', publishedAt: now, scheduledAt: null, publicationSchedule: { state: 'DONE' }, publicationDeliveries: [{ slug: 'telegram', state: 'SENT' }],
      socialLinks: [{ url: 'https://t.me/test/42', externalId: '42' }],
    })
  })

  it('honors rescheduling and cancellation and leaves legacy rows parked', async () => {
    const moved = await createPost()
    const cancelled = await createPost()
    const legacy = await createPost('SCHEDULED')
    const later = new Date('2026-12-07T14:00:00.000Z')
    await scheduler.schedulePublication(moved.id, due, ['telegram'])
    await scheduler.schedulePublication(moved.id, later, [])
    await scheduler.schedulePublication(cancelled.id, due, ['telegram'])
    expect(await scheduler.cancelPublicationSchedule(cancelled.id)).toBe(true)
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)

    expect(await scheduler.publishOnSite(moved.id, now, due)).toBeNull()
    expect(await scheduler.publishOnSite(cancelled.id, now, due)).toBeNull()
    expect(await scheduler.publishOnSite(legacy.id, now, due)).toBeNull()
    expect((await run(now)).published).toBe(0)
    expect((await run(later)).published).toBe(1)
    expect(fetch).not.toHaveBeenCalled()
    expect(await prisma.publicationSchedule.findUnique({ where: { postId: moved.id } })).toMatchObject({ state: 'DONE' })
    expect(await prisma.publicationSchedule.findUnique({ where: { postId: cancelled.id } })).toBeNull()
  })

  it('allows retry after rejection and requires confirmation after a lost response', async () => {
    const post = await createPost()
    await scheduler.schedulePublication(post.id, due, ['telegram'])
    const fetch = vi.fn()
      .mockResolvedValueOnce(Response.json({ ok: false, error_code: 403, description: 'Forbidden' }, { status: 403 }))
      .mockRejectedValueOnce(new TypeError('Connection lost'))
    vi.stubGlobal('fetch', fetch)

    await run(now)
    expect(await prisma.publicationDelivery.findUnique({ where: { postId_slug: { postId: post.id, slug: 'telegram' } } })).toMatchObject({ state: 'FAILED' })
    expect(await retry(post.id, 'telegram')).toMatchObject({ success: true })
    await run(now)
    expect(await prisma.publicationDelivery.findUnique({ where: { postId_slug: { postId: post.id, slug: 'telegram' } } })).toMatchObject({ state: 'UNCERTAIN' })
    expect(await retry(post.id, 'telegram')).toMatchObject({ success: false })
    await run(now)
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(await attach(post.id, telegramId, 'https://t.me/test/70')).toMatchObject({ success: true })
    expect(await prisma.publicationDelivery.findUnique({ where: { postId_slug: { postId: post.id, slug: 'telegram' } } })).toMatchObject({ state: 'SKIPPED' })
  })

  it('does not resend after a restart during an in-flight delivery', async () => {
    const post = await createPost()
    await scheduler.schedulePublication(post.id, due, ['telegram'])
    await scheduler.publishOnSite(post.id, now, due)
    await prisma.publicationDelivery.update({
      where: { postId_slug: { postId: post.id, slug: 'telegram' } },
      data: { state: 'SENDING', updatedAt: new Date('2026-12-07T12:45:00.000Z') },
    })
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)

    await run(now)

    expect(fetch).not.toHaveBeenCalled()
    expect(await prisma.publicationDelivery.findUnique({ where: { postId_slug: { postId: post.id, slug: 'telegram' } } })).toMatchObject({ state: 'UNCERTAIN' })
  })

  it('skips a previously saved external ID even when there is no public URL', async () => {
    const post = await createPost()
    await scheduler.schedulePublication(post.id, due, ['telegram'])
    await scheduler.publishOnSite(post.id, now, due)
    await prisma.socialLink.create({ data: { postId: post.id, socialId: telegramId, url: '', externalId: '51' } })
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)

    await run(now)

    expect(fetch).not.toHaveBeenCalled()
    expect(await prisma.publicationDelivery.findUnique({ where: { postId_slug: { postId: post.id, slug: 'telegram' } } })).toMatchObject({ state: 'SKIPPED' })
  })

  it('does not replace a manually confirmed link with an uncertain result', async () => {
    const post = await createPost()
    await scheduler.schedulePublication(post.id, due, ['telegram'])
    vi.stubGlobal('fetch', vi.fn(async () => {
      expect(await attach(post.id, telegramId, 'https://t.me/test/43')).toMatchObject({ success: true })
      throw new TypeError('Connection lost')
    }))

    await run(now)

    expect(await prisma.publicationDelivery.findUnique({ where: { postId_slug: { postId: post.id, slug: 'telegram' } } })).toMatchObject({ state: 'SKIPPED' })
  })

  it('uses the saved body and the same platforms for immediate and scheduled delivery', async () => {
    const immediate = await createPost()
    const scheduled = await createPost()
    const siteOnly = await createPost()
    const channels = { telegram: true, vk: true }
    const { publishPost } = await import('../actions/publishPost')
    const { saveDraft } = await import('../actions/saveDraft')
    const bodies = [{ type: 'text', html: '<p>Первый &amp; второй</p><p>Следующий абзац</p>' }]
    const tag = await prisma.tag.create({ data: { name: 'Уличное фото', slug: 'street-photo' } })
    try {
      await prisma.post.update({ where: { id: immediate.id }, data: { body: bodies, tags: { connect: { id: tag.id } } } })
      await scheduler.schedulePublication(scheduled.id, due, ['telegram', 'vk'])
      expect(await saveDraft(scheduled.id, { body: { blocks: bodies }, tagIds: [tag.id] })).toMatchObject({ success: true })
      const saved = await prisma.post.findUniqueOrThrow({ where: { id: scheduled.id }, include: { publicationSchedule: true } })
      expect(saved).toMatchObject({ status: 'SCHEDULED', scheduledAt: due, publicationSchedule: { channels: ['telegram', 'vk'], runAt: due } })

      const sent: { platform: string; text: string }[] = []
      let rejectVk = false
      const fetch = vi.fn(async (url: string, input: RequestInit) => {
        if (url.endsWith('/sendMessage')) {
          sent.push({ platform: 'telegram', text: JSON.parse(String(input.body)).text })
          return Response.json({ ok: true, result: { message_id: 42, chat: { username: 'test' } } })
        }
        expect(url).toMatch(/\/wall\.post$/)
        sent.push({ platform: 'vk', text: (input.body as URLSearchParams).get('message') ?? '' })
        return rejectVk
          ? Response.json({ error: { error_code: 15, error_msg: 'Access denied' } })
          : Response.json({ response: { post_id: 81 } })
      })
      vi.stubGlobal('fetch', fetch)

      expect(await publishPost(siteOnly.id, {})).toMatchObject({ success: true, results: [] })
      expect(fetch).not.toHaveBeenCalled()
      expect(await publishPost(immediate.id, channels)).toMatchObject({
        success: true, results: [{ slug: 'telegram', success: true }, { slug: 'vk', success: true }],
      })
      const immediateMessages = sent.splice(0)
      rejectVk = true
      await run(now)
      expect(await prisma.publicationDelivery.findMany({ where: { postId: scheduled.id }, orderBy: { slug: 'asc' } }))
        .toMatchObject([{ slug: 'telegram', state: 'SENT' }, { slug: 'vk', state: 'FAILED' }])
      for (const { platform, text } of immediateMessages) {
        expect(text).toContain('Первый & второй\nСледующий абзац')
        expect(text).toContain(platform === 'vk' ? '#street_photo@test' : '#street_photo')
        expect(sent.find(item => item.platform === platform)?.text.replace(scheduled.slug, immediate.slug)).toBe(text)
      }
      rejectVk = false
      expect(await retry(scheduled.id, 'vk')).toMatchObject({ success: true })
      await run(now)
      await run(now)
      expect(sent.filter(item => item.platform === 'telegram')).toHaveLength(1)
      expect(sent.filter(item => item.platform === 'vk')).toHaveLength(2)
      const link = await prisma.socialLink.findUniqueOrThrow({ where: { postId_socialId: { postId: scheduled.id, socialId: vkId } } })
      expect(link).toMatchObject({ url: 'https://vk.com/wall-23_81', externalId: '81' })
      expect(await attach(scheduled.id, vkId, 'https://vk.com/wall-23_81?from=studio')).toMatchObject({ success: true })
      expect(await prisma.socialLink.findUnique({ where: { id: link.id } })).toMatchObject({ externalId: '81' })
      expect(fetch).toHaveBeenCalledTimes(5)
    } finally {
      await prisma.tag.delete({ where: { id: tag.id } })
    }
  })

  it('runs the HTTP endpoint only with a valid token and skips an attached original', async () => {
    const post = await createPost()
    await scheduler.schedulePublication(post.id, new Date('2020-01-01T10:00:00.000Z'), ['telegram'])
    await attach(post.id, telegramId, 'https://t.me/test/1234')
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    vi.stubEnv('SCHEDULER_SECRET', 'local-scheduler-test')
    const { POST } = await import('@/app/api/internal/publish-scheduled/route')
    const endpoint = 'http://127.0.0.1/api/internal/publish-scheduled'

    expect((await POST(new Request(endpoint, { method: 'POST' }))).status).toBe(401)
    expect(await prisma.post.findUnique({ where: { id: post.id } })).toMatchObject({ status: 'SCHEDULED' })
    const response = await POST(new Request(endpoint, {
      method: 'POST', headers: { authorization: 'Bearer local-scheduler-test' },
    }))

    expect(response.status).toBe(200)
    expect(fetch).not.toHaveBeenCalled()
    expect(await prisma.post.findUnique({ where: { id: post.id } })).toMatchObject({ status: 'PUBLISHED' })
    expect(await prisma.publicationDelivery.findUnique({ where: { postId_slug: { postId: post.id, slug: 'telegram' } } })).toMatchObject({ state: 'SKIPPED' })
  })
})
