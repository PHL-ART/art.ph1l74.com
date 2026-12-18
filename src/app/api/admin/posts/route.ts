import { getServerSession } from 'next-auth'
import { NextRequest } from 'next/server'
import { Prisma } from '@/generated/prisma'
import { authOptions } from '@/lib/auth'
import { getCalendarPosts, getArchivePosts, getAllPostsForArchive, getArchivePage, getEditTaxonomy, type ArchiveFilters } from '@/features/admin/queries'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    return await loadPosts(new URL(req.url).searchParams)
  } catch (error) {
    console.error('[admin/posts] Failed to load posts', error)
    if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2021', 'P2022'].includes(error.code)) {
      return Response.json({ error: 'Студия ожидает обновления схемы базы данных.' }, { status: 503 })
    }
    return Response.json({ error: 'Не удалось загрузить посты.' }, { status: 500 })
  }
}

async function loadPosts(searchParams: URLSearchParams) {
  const mode = searchParams.get('mode')

  if (mode === 'taxonomy') return Response.json(await getEditTaxonomy())

  if (mode === 'archive') {
    const sort = searchParams.get('sort')
    const filters: ArchiveFilters = {
      search: searchParams.get('search') ?? undefined,
      status: searchParams.get('status') ?? undefined,
      specialOnly: searchParams.get('format') === 'SPECIAL',
      categorySlug: searchParams.get('category') ?? undefined,
      tagSlug: searchParams.get('tag') ?? undefined,
      sort: sort === 'title' || sort === 'publishedAt' || sort === 'viewCount' ? sort : undefined,
      direction: searchParams.get('direction') === 'asc' ? 'asc' : 'desc',
    }
    if (searchParams.has('page')) {
      const page = Number(searchParams.get('page'))
      if (!Number.isSafeInteger(page) || page < 1) return Response.json({ error: 'Некорректный номер страницы.' }, { status: 400 })
      return Response.json(await getArchivePage(filters, page))
    }
    const posts = await getAllPostsForArchive(filters)
    return Response.json({ posts })
  }

  const yearRaw = searchParams.get('year')
  const monthRaw = searchParams.get('month')

  const year = yearRaw ? parseInt(yearRaw, 10) : new Date().getFullYear()
  const month = monthRaw ? parseInt(monthRaw, 10) : new Date().getMonth() + 1

  if (isNaN(year) || isNaN(month) || month < 1 || month > 12) {
    return Response.json({ error: 'Invalid year or month' }, { status: 400 })
  }

  const [calendarPosts, archivePosts] = await Promise.all([
    getCalendarPosts(year, month),
    getArchivePosts(),
  ])

  return Response.json({ calendarPosts, archivePosts })
}
