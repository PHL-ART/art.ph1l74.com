export const dynamic = 'force-dynamic'

import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { getPostBySlug } from '@/entities/post/queries'
import { getRelatedPosts } from '@/entities/post/relatedPosts'
import { ArticleView } from '@/entities/post/ui/ArticleView'
import { ReadingProgress, SocialLinks } from '@/shared/ui'
import { getMediaBaseUrl } from '@/shared/lib/getPostUrl'
import { articleFont } from '@/shared/lib/articleFont'
import { SpecialProjectView } from '@/entities/post/ui/SpecialProject'
import { extractLead } from '@/shared/lib/extractLead'
import { getGeneratedPreviewImage, getPublicUrl, SITE_NAME } from '@/shared/lib/publicMetadata'
import { ViewCounter } from './ViewCounter'

export const revalidate = 300

interface Props {
  params: { postSlug: string }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await getPostBySlug(params.postSlug)
  if (!post) return {}

  const url = getPublicUrl(`/post/${encodeURIComponent(post.slug)}`)
  const description = extractLead(post.specialProject ?? post.body)?.slice(0, 160) ?? ''

  const title = `${post.title} — ${SITE_NAME}`
  const image = getGeneratedPreviewImage(post.title, post.categories[0]?.name, post.coverImageKey)

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: 'article',
      title,
      description,
      url,
      siteName: SITE_NAME,
      locale: 'ru_RU',
      images: [image],
      ...(post.publishedAt && { publishedTime: post.publishedAt.toISOString() }),
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [image],
    },
  }
}

export default async function PostPage({ params }: Props) {
  const post = await getPostBySlug(params.postSlug)
  if (!post) notFound()

  if (post.specialProject) return (
    <div className={articleFont.variable}>
      <ReadingProgress />
      <ViewCounter postSlug={params.postSlug} />
      <SpecialProjectView title={post.title} project={post.specialProject}
        coverImageKey={post.coverImageKey} mediaBase={getMediaBaseUrl()} />
      <div className="mx-auto max-w-[48rem] px-5 pb-12 md:px-10"><SocialLinks links={post.socialLinks} /></div>
    </div>
  )

  const relatedPosts = await getRelatedPosts(post.id)
  return (
    <>
      <ReadingProgress />
      <ViewCounter postSlug={params.postSlug} />
      <ArticleView {...post} blocks={post.body} mediaBase={getMediaBaseUrl()} relatedPosts={relatedPosts} />
    </>
  )
}
