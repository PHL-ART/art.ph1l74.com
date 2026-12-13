// @vitest-environment node
import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { getServerSession } from 'next-auth'
import { revalidatePath } from 'next/cache'
import type { PrismaClient } from '@/generated/prisma'

const databaseUrl = process.env.PHL_SCHEDULER_TEST_DATABASE_URL
const describeDatabase = databaseUrl ? describe : describe.skip

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('next-auth', () => ({ getServerSession: vi.fn() }))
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

describeDatabase('bulk edit on PostgreSQL', () => {
  let prisma: PrismaClient
  let bulkEditPublished: typeof import('./bulkEditPublished').bulkEditPublished
  const id = randomUUID()

  beforeAll(async () => {
    ({ prisma } = await import('@/shared/lib/prisma'))
    const actions = await import('./bulkEditPublished')
    bulkEditPublished = actions.bulkEditPublished
  })

  afterAll(async () => {
    if (!prisma) return
    try {
      await prisma.post.deleteMany({ where: { slug: { startsWith: id } } })
      await prisma.category.deleteMany({ where: { slug: { startsWith: id } } })
      await prisma.tag.deleteMany({ where: { slug: { startsWith: id } } })
    } finally {
      await prisma.$disconnect()
    }
  })

  it('updates 12 selected publications together, preserves tags, and rejects an unavailable selection', async () => {
    const [oldCategory, otherCategory, newCategory, oldTag, newTag] = await Promise.all([
      prisma.category.create({ data: { slug: `${id}-old`, name: 'Фото' } }),
      prisma.category.create({ data: { slug: `${id}-other`, name: 'Тексты' } }),
      prisma.category.create({ data: { slug: `${id}-new`, name: 'Кино' } }),
      prisma.tag.create({ data: { slug: `${id}-existing-tag`, name: 'поездки' } }),
      prisma.tag.create({ data: { slug: `${id}-added-tag`, name: 'архив' } }),
    ])
    const posts = await Promise.all(Array.from({ length: 14 }, (_, index) => prisma.post.create({
      data: {
        slug: `${id}-post-${index}`, title: 'Тестовый материал', body: { blocks: [] },
        status: index === 13 ? 'DRAFT' : 'PUBLISHED',
        categories: { connect: [{ id: oldCategory.id }, { id: otherCategory.id }] },
        tags: { connect: { id: oldTag.id } },
      },
    })))
    const chosen = posts.slice(0, 12).map(post => post.id)
    const changes = { postIds: chosen, categoryId: newCategory.id, tagIds: [newTag.id] }

    vi.mocked(getServerSession).mockResolvedValueOnce(null).mockResolvedValue({ user: {} })
    expect(await bulkEditPublished(changes)).toMatchObject({ success: false })
    expect(await bulkEditPublished({ ...changes, postIds: [...chosen, posts[13].id] })).toMatchObject({ success: false })
    expect(await bulkEditPublished({ ...changes, tagIds: ['missing-tag'] })).toMatchObject({ success: false })
    expect(await prisma.post.count({ where: { id: { in: chosen }, categories: { some: { id: newCategory.id } } } })).toBe(0)
    expect(revalidatePath).not.toHaveBeenCalled()

    expect(await bulkEditPublished({ ...changes, postIds: [...chosen, chosen[0]] })).toEqual({ success: true, count: 12 })
    expect(await bulkEditPublished({ postIds: chosen, categoryId: null, tagIds: [newTag.id] })).toEqual({ success: true, count: 12 })
    const updated = await prisma.post.findMany({
      where: { id: { in: posts.map(post => post.id) } },
      include: { categories: true, tags: true },
    })
    for (const post of updated) {
      const selected = chosen.includes(post.id)
      expect(post.categories.map(category => category.id).sort()).toEqual(selected ? [newCategory.id] : [oldCategory.id, otherCategory.id].sort())
      expect(post.tags.map(tag => tag.id).sort()).toEqual(selected ? [oldTag.id, newTag.id].sort() : [oldTag.id])
    }
    expect(revalidatePath).toHaveBeenCalledWith(`/${oldCategory.slug}`)
    expect(revalidatePath).toHaveBeenCalledWith(`/${newCategory.slug}`)
  }, 20_000)
})
