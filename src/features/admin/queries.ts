import { prisma } from '@/shared/lib/prisma'
import { ARCHIVE_POST_LIMIT, type AdminPost, type ArchiveSort, type EditTaxonomy } from './types'
import type { Prisma } from '@/generated/prisma'

export interface ArchiveFilters {
  search?: string
  status?: string
  categorySlug?: string
  tagSlug?: string
  sort?: ArchiveSort
  direction?: 'asc' | 'desc'
}

const adminPostSelect = {
  id: true, title: true, slug: true, status: true,
  scheduledAt: true, publishedAt: true, coverImageKey: true,
  viewCount: true, updatedAt: true,
  categories: { select: { name: true, slug: true } },
  socialLinks: {
    select: { id: true, url: true, social: { select: { name: true } } },
    orderBy: { social: { name: 'asc' } },
  },
} as const

export async function getCalendarPosts(year: number, month: number): Promise<AdminPost[]> {
  const start = new Date(year, month - 1, 1)
  const end = new Date(year, month, 0, 23, 59, 59, 999)
  const posts = await prisma.post.findMany({
    where: {
      OR: [
        { publishedAt: { gte: start, lte: end } },
        { scheduledAt: { gte: start, lte: end } },
      ],
    },
    select: { ...adminPostSelect, publicationSchedule: { select: { channels: true } } },
    orderBy: [{ scheduledAt: 'asc' }, { publishedAt: 'asc' }],
  })
  return posts.map(({ publicationSchedule, ...p }) => ({
    ...p,
    scheduledChannels: publicationSchedule?.channels,
    status: p.status as AdminPost['status'],
    scheduledAt: p.scheduledAt?.toISOString() ?? null,
    publishedAt: p.publishedAt?.toISOString() ?? null,
    updatedAt: p.updatedAt?.toISOString() ?? null,
  }))
}

export async function getArchivePosts(): Promise<AdminPost[]> {
  const posts = await prisma.post.findMany({
    where: { status: 'PUBLISHED' },
    orderBy: { publishedAt: 'desc' },
    take: 20,
    select: adminPostSelect,
  })
  return posts.map(p => ({
    ...p,
    status: p.status as AdminPost['status'],
    scheduledAt: p.scheduledAt?.toISOString() ?? null,
    publishedAt: p.publishedAt?.toISOString() ?? null,
    updatedAt: p.updatedAt?.toISOString() ?? null,
  }))
}

export async function getAllPostsForArchive(filters: ArchiveFilters = {}): Promise<AdminPost[]> {
  const where: Record<string, unknown> = {}

  if (filters.search) {
    where.title = { contains: filters.search, mode: 'insensitive' }
  }
  if (filters.status && ['DRAFT', 'SCHEDULED', 'PUBLISHED'].includes(filters.status)) {
    where.status = filters.status
  }
  if (filters.categorySlug) {
    where.categories = { some: { slug: filters.categorySlug } }
  }
  if (filters.tagSlug) {
    where.tags = { some: { slug: filters.tagSlug } }
  }

  const posts = await prisma.post.findMany({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    where: where as any,
    select: {
      ...adminPostSelect,
      tags: { select: { name: true }, orderBy: { name: 'asc' } },
    },
    orderBy: archiveOrder(filters),
    take: ARCHIVE_POST_LIMIT,
  })

  return posts.map(p => ({
    ...p,
    status: p.status as AdminPost['status'],
    scheduledAt: p.scheduledAt?.toISOString() ?? null,
    publishedAt: p.publishedAt?.toISOString() ?? null,
    updatedAt: p.updatedAt?.toISOString() ?? null,
  }))
}

export async function getEditTaxonomy(): Promise<EditTaxonomy> {
  const [categories, tags] = await Promise.all([
    prisma.category.findMany({ select: { id: true, name: true }, orderBy: { order: 'asc' } }),
    prisma.tag.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } }),
  ])
  return { categories, tags }
}

function archiveOrder({ sort, direction = 'desc' }: ArchiveFilters): Prisma.PostOrderByWithRelationInput[] {
  if (sort === 'publishedAt') return [{ publishedAt: { sort: direction, nulls: 'last' } }, { id: 'asc' }]
  if (sort) return [{ [sort]: direction }, { id: 'asc' }]
  return [{ updatedAt: 'desc' }, { id: 'asc' }]
}
