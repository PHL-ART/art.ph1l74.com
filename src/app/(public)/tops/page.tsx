import { getPublishedSpecialProjects } from '@/entities/post/queries'
import { PostSection } from '@/entities/post/ui/PostSection'
import { getWebsiteMetadata } from '@/shared/lib/publicMetadata'
import { getSectionPage, SECTION_PAGE_SIZE, TOPS_SLUG, TOPS_TITLE } from '@/shared/lib/publicSections'

export const dynamic = 'force-dynamic'

const path = `/${TOPS_SLUG}`

export const metadata = getWebsiteMetadata(path, TOPS_TITLE, 'Спецпроекты журнала PHL·ART')

export default async function TopsPage({ searchParams }: { searchParams: { page?: string } }) {
  const page = getSectionPage(searchParams.page)
  const { posts, total } = await getPublishedSpecialProjects({ page, limit: SECTION_PAGE_SIZE })
  return (
    <PostSection title={TOPS_TITLE} path={path} posts={posts}
      page={page} totalPages={Math.ceil(total / SECTION_PAGE_SIZE)} />
  )
}
