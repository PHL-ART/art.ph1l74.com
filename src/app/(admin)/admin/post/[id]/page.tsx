export const dynamic = 'force-dynamic'

import { redirect, notFound } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/shared/lib/prisma'
import { PostEditor } from '@/features/editor/ui/PostEditor'
import { normalizePublicLink } from '@/shared/lib/publicLink'

export default async function PostEditorPage({ params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions)
  if (!session) redirect('/admin/login')

  const [post, allCategories, allTags, platforms] = await Promise.all([
    prisma.post.findUnique({
      where: { id: params.id },
      include: {
        categories: { select: { id: true, name: true } },
        tags: { select: { id: true, name: true } },
        socialLinks: { select: { socialId: true, url: true, social: { select: { slug: true } } } },
        publicationDeliveries: { select: { slug: true, state: true, error: true }, orderBy: { slug: 'asc' } },
        publicationSchedule: { select: { state: true, channels: true } },
      },
    }),
    prisma.category.findMany({ select: { id: true, name: true }, orderBy: { order: 'asc' } }),
    prisma.tag.findMany({ select: { id: true, name: true } }),
    prisma.social.findMany({ select: { id: true, name: true, slug: true, type: true }, orderBy: { name: 'asc' } }),
  ])

  if (!post) notFound()

  return (
    <PostEditor
      post={{
        id: post.id,
        title: post.title,
        slug: post.slug,
        body: (Array.isArray(post.body) ? { blocks: post.body } : post.body) as { blocks: unknown[] },
        status: post.status,
        isFeatured: post.isFeatured,
        coverImageKey: post.coverImageKey,
        categories: post.categories,
        tags: post.tags,
        socialLinks: post.socialLinks.map(({ socialId, url }) => ({ socialId, url })),
        scheduledAt: post.scheduledAt?.toISOString() ?? null,
        publicationSchedule: post.publicationSchedule,
        deliveries: post.publicationDeliveries.map(delivery => ({
          ...delivery,
          name: platforms.find(platform => platform.slug === delivery.slug)?.name ?? delivery.slug,
          url: normalizePublicLink(post.socialLinks.find(link => link.social.slug === delivery.slug)?.url),
        })),
      }}
      allCategories={allCategories}
      allTags={allTags}
      sourcePlatforms={platforms.filter(platform => platform.type === 'AFTER_POSTING')}
    />
  )
}
