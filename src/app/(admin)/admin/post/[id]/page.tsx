export const dynamic = 'force-dynamic'

import { redirect, notFound } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/shared/lib/prisma'
import { PostEditor } from '@/features/editor/ui/PostEditor'
import { normalizePublicLink } from '@/shared/lib/publicLink'
import { getEditTaxonomy } from '@/features/admin/queries'
import { readPostBlocks, readSpecialProject } from '@/entities/post/specialProject'

export default async function PostEditorPage({ params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions)
  if (!session) redirect('/admin/login')

  const [post, taxonomy, platforms] = await Promise.all([
    prisma.post.findUnique({
      where: { id: params.id },
      include: {
        categories: { select: { id: true, name: true } },
        tags: { select: { id: true, name: true } },
        socialLinks: {
          select: { id: true, socialId: true, url: true, social: { select: { id: true, name: true, iconUrl: true, slug: true } } },
          orderBy: { createdAt: 'asc' },
        },
        publicationDeliveries: { select: { slug: true, state: true, error: true }, orderBy: { slug: 'asc' } },
        publicationSchedule: { select: { state: true, channels: true, error: true } },
      },
    }),
    getEditTaxonomy(),
    prisma.social.findMany({ select: { id: true, name: true, slug: true }, orderBy: { name: 'asc' } }),
  ])

  if (!post) notFound()
  const specialProject = post.format === 'SPECIAL' ? readSpecialProject(post.body) : null
  if (post.format === 'SPECIAL' && !specialProject) notFound()

  return (
    <PostEditor
      key={post.id}
      post={{
        id: post.id,
        title: post.title,
        slug: post.slug,
        body: { blocks: specialProject ? [] : readPostBlocks(post.body) },
        specialProject,
        status: post.status,
        isFeatured: post.isFeatured,
        coverImageKey: post.coverImageKey,
        categories: post.categories,
        tags: post.tags,
        socialLinks: post.socialLinks,
        publishedAt: post.publishedAt?.toISOString() ?? null,
        scheduledAt: post.scheduledAt?.toISOString() ?? null,
        publicationSchedule: post.publicationSchedule,
        deliveries: post.publicationDeliveries.map(delivery => ({
          ...delivery,
          name: platforms.find(platform => platform.slug === delivery.slug)?.name ?? delivery.slug,
          url: normalizePublicLink(post.socialLinks.find(link => link.social.slug === delivery.slug)?.url),
        })),
      }}
      allCategories={taxonomy.categories}
      allTags={taxonomy.tags}
      sourcePlatforms={platforms}
    />
  )
}
