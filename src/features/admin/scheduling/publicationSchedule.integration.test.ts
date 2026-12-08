import { randomUUID } from 'node:crypto'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { PrismaClient } from '@/generated/prisma'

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
  let retry: typeof import('@/features/admin/actions/managePublicationSchedule').retryScheduledTelegram
  let attach: typeof import('@/features/admin/actions/savePostSocialLink').savePostSocialLink
  let telegramId: string

  beforeAll(async () => {
    ({ prisma } = await import('@/shared/lib/prisma'))
    scheduler = await import('./publicationSchedule')
    run = (await import('./runScheduledPublications')).runScheduledPublications
    retry = (await import('@/features/admin/actions/managePublicationSchedule')).retryScheduledTelegram
    attach = (await import('@/features/admin/actions/savePostSocialLink')).savePostSocialLink
    const telegram = await prisma.social.create({
      data: { name: 'Telegram test', slug: 'telegram', type: 'CROSS_POSTING', apiToken: 'test-bot', config: { channelId: '@test' } },
    })
    telegramId = telegram.id
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  afterAll(async () => {
    if (!prisma) return
    try {
      await prisma.post.deleteMany({ where: { id: { in: postIds } } })
      if (telegramId) await prisma.social.delete({ where: { id: telegramId } })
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
    expect(await scheduler.schedulePublication(post.id, due, true)).toBe(true)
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
      include: { publicationSchedule: true, socialLinks: true },
    })
    expect(current).toMatchObject({
      status: 'PUBLISHED', publishedAt: now, scheduledAt: null, publicationSchedule: { state: 'SENT' },
      socialLinks: [{ url: 'https://t.me/test/42', externalId: '42' }],
    })
  })

  it('honors rescheduling and cancellation and leaves legacy rows parked', async () => {
    const moved = await createPost()
    const cancelled = await createPost()
    const legacy = await createPost('SCHEDULED')
    const later = new Date('2026-12-07T14:00:00.000Z')
    await scheduler.schedulePublication(moved.id, due, true)
    await scheduler.schedulePublication(moved.id, later, false)
    await scheduler.schedulePublication(cancelled.id, due, true)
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
    await scheduler.schedulePublication(post.id, due, true)
    const fetch = vi.fn()
      .mockResolvedValueOnce(Response.json({ ok: false, error_code: 403, description: 'Forbidden' }, { status: 403 }))
      .mockRejectedValueOnce(new TypeError('Connection lost'))
    vi.stubGlobal('fetch', fetch)

    await run(now)
    expect(await prisma.publicationSchedule.findUnique({ where: { postId: post.id } })).toMatchObject({ state: 'FAILED' })
    expect(await retry(post.id)).toMatchObject({ success: true })
    await run(now)
    expect(await prisma.publicationSchedule.findUnique({ where: { postId: post.id } })).toMatchObject({ state: 'UNCERTAIN' })
    expect(await retry(post.id)).toMatchObject({ success: false })
    await run(now)
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(await attach(post.id, telegramId, 'https://t.me/test/70', 'ANNOUNCEMENT')).toMatchObject({ success: true })
    expect(await prisma.publicationSchedule.findUnique({ where: { postId: post.id } })).toMatchObject({ state: 'SKIPPED' })
  })

  it('does not resend after a restart during an in-flight delivery', async () => {
    const post = await createPost()
    await scheduler.schedulePublication(post.id, due, true)
    await scheduler.publishOnSite(post.id, now, due)
    await prisma.publicationSchedule.update({
      where: { postId: post.id },
      data: { state: 'SENDING', updatedAt: new Date('2026-12-07T12:45:00.000Z') },
    })
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)

    await run(now)

    expect(fetch).not.toHaveBeenCalled()
    expect(await prisma.publicationSchedule.findUnique({ where: { postId: post.id } })).toMatchObject({ state: 'UNCERTAIN' })
  })

  it('recovers a confirmed delivery when the response was saved before a restart', async () => {
    const post = await createPost()
    await scheduler.schedulePublication(post.id, due, true)
    await scheduler.publishOnSite(post.id, now, due)
    await prisma.publicationSchedule.update({
      where: { postId: post.id },
      data: { state: 'SENDING', updatedAt: new Date('2026-12-07T12:45:00.000Z') },
    })
    await prisma.socialLink.create({ data: { postId: post.id, socialId: telegramId, url: '', externalId: '51' } })
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)

    await run(now)

    expect(fetch).not.toHaveBeenCalled()
    expect(await prisma.publicationSchedule.findUnique({ where: { postId: post.id } })).toMatchObject({ state: 'SENT' })
  })

  it('does not replace a manually confirmed link with an uncertain result', async () => {
    const post = await createPost()
    await scheduler.schedulePublication(post.id, due, true)
    vi.stubGlobal('fetch', vi.fn(async () => {
      expect(await attach(post.id, telegramId, 'https://t.me/test/43', 'ANNOUNCEMENT')).toMatchObject({ success: true })
      throw new TypeError('Connection lost')
    }))

    await run(now)

    expect(await prisma.publicationSchedule.findUnique({ where: { postId: post.id } })).toMatchObject({ state: 'SKIPPED' })
  })

  it('runs the HTTP endpoint only with a valid token and skips an attached original', async () => {
    const post = await createPost()
    await scheduler.schedulePublication(post.id, new Date('2020-01-01T10:00:00.000Z'), true)
    await attach(post.id, telegramId, 'https://t.me/test/1234', 'ORIGINAL')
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
    expect(await prisma.publicationSchedule.findUnique({ where: { postId: post.id } })).toMatchObject({ state: 'SKIPPED' })
  })
})
