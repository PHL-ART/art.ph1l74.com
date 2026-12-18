export const dynamic = 'force-dynamic'

import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { getCategoryBySlug } from '@/entities/category/queries'
import { getPostsByCategory } from '@/entities/post/queries'
import { getWebsiteMetadata } from '@/shared/lib/publicMetadata'
import { PostSection } from '@/entities/post/ui/PostSection'
import { getSectionPage, SECTION_PAGE_SIZE } from '@/shared/lib/publicSections'

interface Props {
  params: { categorySlug: string }
  searchParams: { page?: string }
}

export async function generateMetadata({
  params,
}: {
  params: { categorySlug: string }
}): Promise<Metadata> {
  const category = await getCategoryBySlug(params.categorySlug)
  if (!category) return {}

  const description = category.description ?? `Материалы раздела «${category.name}»`
  return getWebsiteMetadata(`/${encodeURIComponent(category.slug)}`, category.name, description)
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const category = await getCategoryBySlug(params.categorySlug)
  if (!category) notFound()

  const page = getSectionPage(searchParams.page)
  const { posts, total } = await getPostsByCategory(category.slug, { page, limit: SECTION_PAGE_SIZE })
  return (
    <PostSection title={category.name} path={`/${encodeURIComponent(category.slug)}`} categorySlug={category.slug}
      posts={posts} page={page} totalPages={Math.ceil(total / SECTION_PAGE_SIZE)} />
  )
}
