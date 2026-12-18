import { prisma } from '@/shared/lib/prisma'
import type { Prisma } from '@/generated/prisma'
import type { PostPreview, PostFull, Block } from './types'
import { readPostBlocks, readSpecialProject } from './specialProject'

const categorySelect = { id: true, name: true, slug: true } as const

const tagSelect = { id: true, name: true, slug: true } as const

const postPreviewSelect = {
  id: true,
  title: true,
  slug: true,
  coverImageKey: true,
  publishedAt: true,
  isFeatured: true,
  body: true,
  categories: { select: categorySelect },
  tags: { select: tagSelect },
} as const

export async function getFeaturedPost(): Promise<PostPreview | null> {
  return prisma.post.findFirst({
    where: { status: 'PUBLISHED', isFeatured: true },
    orderBy: { publishedAt: 'desc' },
    select: postPreviewSelect,
  })
}

export async function getRecentPosts(limit: number, offset = 0): Promise<PostPreview[]> {
  return prisma.post.findMany({
    where: { status: 'PUBLISHED', isFeatured: false, format: 'ARTICLE' },
    orderBy: { publishedAt: 'desc' },
    take: limit,
    skip: offset,
    select: postPreviewSelect,
  })
}

export async function getAllPosts(limit: number, offset = 0): Promise<PostPreview[]> {
  return prisma.post.findMany({
    where: { status: 'PUBLISHED', format: 'ARTICLE' },
    orderBy: { publishedAt: 'desc' },
    take: limit,
    skip: offset,
    select: postPreviewSelect,
  })
}

export async function getPostBySlug(slug: string): Promise<PostFull | null> {
  const post = await prisma.post.findFirst({
    where: { slug, status: 'PUBLISHED' },
    include: {
      categories: { select: categorySelect },
      tags: { select: { id: true, name: true, slug: true } },
      socialLinks: {
        include: { social: { select: { id: true, name: true, iconUrl: true } } },
        orderBy: { createdAt: 'asc' },
      },
    },
  })
  if (!post) return null
  const specialProject = post.format === 'SPECIAL' ? readSpecialProject(post.body) : null
  if (post.format === 'SPECIAL' && !specialProject) return null
  return { ...post, body: specialProject ? [] : readPostBlocks(post.body) as Block[], specialProject }
}

export async function getPostsByCategory(
  categorySlug: string,
  pagination: { page: number; limit: number }
): Promise<{ posts: PostPreview[]; total: number }> {
  return getSectionPosts({
    status: 'PUBLISHED',
    format: 'ARTICLE',
    categories: { some: { slug: categorySlug } },
  }, pagination)
}

export async function getPublishedSpecialProjects(pagination: { page: number; limit: number }) {
  return getSectionPosts({ status: 'PUBLISHED', format: 'SPECIAL' }, pagination)
}

async function getSectionPosts(
  where: Prisma.PostWhereInput,
  { page, limit }: { page: number; limit: number },
): Promise<{ posts: PostPreview[]; total: number }> {
  const [posts, total] = await prisma.$transaction([
    prisma.post.findMany({
      where,
      orderBy: [{ publishedAt: 'desc' }, { id: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
      select: postPreviewSelect,
    }),
    prisma.post.count({ where }),
  ])
  return { posts, total }
}
