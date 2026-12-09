'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useSelector, useDispatch } from 'react-redux'
import type { RootState, AppDispatch } from '@/shared/store'
import { setMonth, setSelectedPostId, setChannelOverride } from '@/features/admin/model/adminSlice'
import type { AdminPost } from '@/features/admin/types'
import { publishPost } from '@/features/admin/actions/publishPost'
import type { CrossPostResult } from '@/features/crossposting/types'
import { AdminSidebar } from './AdminSidebar'
import { AdminTopbar } from './AdminTopbar'
import { AdminCalendar } from './AdminCalendar'
import { AdminAgenda } from './AdminAgenda'
import { CrossPostingPanel } from './CrossPostingPanel'
import { AdminArchive } from './AdminArchive'
import { AdminBottomNav } from './AdminBottomNav'
import { ArchiveView } from './ArchiveView'
import { DraftsTable } from './DraftsTable'
import { fetchAdminPosts } from '@/features/admin/lib/fetchAdminPosts'

export function AdminDashboard() {
  const router = useRouter()
  const dispatch = useDispatch<AppDispatch>()
  const { currentYear, currentMonth, selectedPostId, channelOverrides, currentView } = useSelector(
    (state: RootState) => state.admin
  )

  const [calendarPosts, setCalendarPosts] = useState<AdminPost[]>([])
  const [archivePosts, setArchivePosts] = useState<AdminPost[]>([])
  const [draftPosts, setDraftPosts] = useState<AdminPost[]>([])
  const [crossProviders, setCrossProviders] = useState<{ id: string; name: string; slug: string }[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [overviewError, setOverviewError] = useState('')
  const [draftsError, setDraftsError] = useState('')
  const [isPublishing, setIsPublishing] = useState(false)
  const [publishResults, setPublishResults] = useState<CrossPostResult[] | null>(null)

  const fetchOverview = useCallback(async (signal?: AbortSignal) => {
    setIsLoading(true)
    setOverviewError('')
    try {
      const data = await fetchAdminPosts<{ calendarPosts: AdminPost[]; archivePosts: AdminPost[] }>(
        `year=${currentYear}&month=${currentMonth}`, signal,
      )
      if (signal?.aborted) return
      setCalendarPosts(data.calendarPosts)
      setArchivePosts(data.archivePosts)
    } catch (error) {
      if (!signal?.aborted) setOverviewError((error as Error).message)
    } finally {
      if (!signal?.aborted) setIsLoading(false)
    }
  }, [currentYear, currentMonth])

  useEffect(() => {
    const controller = new AbortController()
    void fetchOverview(controller.signal)
    return () => controller.abort()
  }, [fetchOverview])

  const fetchDrafts = useCallback(async () => {
    setDraftsError('')
    try {
      const data = await fetchAdminPosts<{ posts: AdminPost[] }>('mode=archive&status=DRAFT')
      setDraftPosts(data.posts)
    } catch (error) {
      setDraftsError((error as Error).message)
    }
  }, [])

  useEffect(() => { fetchDrafts() }, [fetchDrafts])

  useEffect(() => {
    fetch('/api/admin/services?type=CROSS_POSTING&configured=true')
      .then(r => r.json())
      .then(d => setCrossProviders(d.services ?? []))
      .catch(console.error)
  }, [])

  const selectedPost = calendarPosts.find(p => p.id === selectedPostId) ?? archivePosts.find(p => p.id === selectedPostId) ?? null
  const channels: Record<string, boolean> = {
    ...Object.fromEntries((selectedPost?.scheduledChannels ?? []).map(slug => [slug, true])),
    ...channelOverrides[selectedPostId ?? ''],
  }

  async function handlePublish() {
    if (!selectedPostId) return
    setIsPublishing(true)
    setPublishResults(null)
    try {
      const result = await publishPost(selectedPostId, channels)
      if (result.success) {
        setPublishResults(result.results ?? null)
        await Promise.all([fetchOverview(), fetchDrafts()])
      } else {
        setOverviewError(result.error ?? 'Не удалось опубликовать пост.')
      }
    } catch {
      setOverviewError('Не удалось получить результат публикации.')
    } finally {
      setIsPublishing(false)
    }
  }

  function handleDeleted(id: string) {
    setCalendarPosts(posts => posts.filter(post => post.id !== id))
    setArchivePosts(posts => posts.filter(post => post.id !== id))
    setDraftPosts(posts => posts.filter(post => post.id !== id))
    if (selectedPostId === id) {
      dispatch(setSelectedPostId(null))
      setPublishResults(null)
    }
  }

  function handleSelectPost(id: string) {
    setPublishResults(null)
    dispatch(setSelectedPostId(id === selectedPostId ? null : id))
  }

  useEffect(() => {
    if (!selectedPostId || currentView !== 'overview') return
    function clearOutside(event: PointerEvent) {
      if (!(event.target instanceof Element) || event.target.closest('[data-calendar-post], [data-calendar-panel]')) return
      dispatch(setSelectedPostId(null))
      setPublishResults(null)
    }
    document.addEventListener('pointerdown', clearOutside)
    return () => document.removeEventListener('pointerdown', clearOutside)
  }, [selectedPostId, currentView, dispatch])

  function handleNavigate(year: number, month: number) {
    dispatch(setMonth({ year, month }))
    dispatch(setSelectedPostId(null))
  }

  function handleToggleChannel(channel: string, enabled: boolean) {
    if (!selectedPostId) return
    dispatch(setChannelOverride({ postId: selectedPostId, channel, enabled }))
  }

  return (
    <div className="flex min-h-screen" style={{ background: '#0e0a0b', color: '#fff' }}>
      <AdminSidebar />

      <div className="flex flex-col flex-1 min-w-0">
        <AdminTopbar />
        {overviewError && <p role="alert" className="mx-5 mt-4 text-sm text-red-400">Календарь и архив. {overviewError}</p>}
        {draftsError && <p role="alert" className="mx-5 mt-4 text-sm text-red-400">Черновики. {draftsError}</p>}

        {/* Desktop body */}
        <div className="hidden lg:flex flex-col flex-1 gap-5 overflow-auto">
          {currentView === 'overview' ? (
            <div style={{ padding: '24px 30px', display: 'flex', flexDirection: 'column', gap: 22 }}>
              {/* Calendar + cross-posting panel */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 360px', gap: 22, alignItems: 'start' }}>
                <AdminCalendar
                  posts={calendarPosts}
                  year={currentYear}
                  month={currentMonth}
                  selectedPostId={selectedPostId}
                  onSelectPost={handleSelectPost}
                  onNavigate={handleNavigate}
                  isLoading={isLoading}
                />
                <CrossPostingPanel
                  onDeleted={handleDeleted}
                  post={selectedPost}
                  providers={crossProviders}
                  channels={channels}
                  onToggle={handleToggleChannel}
                  onPublish={handlePublish}
                  isPublishing={isPublishing}
                  publishResults={publishResults}
                />
              </div>

              {/* Drafts + Archive — equal-width two columns */}
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 22, alignItems: 'start' }}>
                <DraftsTable
                  posts={draftPosts}
                  selectedPostId={selectedPostId}
                  onSelectPost={id => router.push(`/admin/post/${id}`)}
                  onDeleted={fetchDrafts}
                />
                <AdminArchive
                  onDeleted={handleDeleted}
                  posts={archivePosts}
                  onSelectPost={id => router.push(`/admin/post/${id}`)}
                />
              </div>
            </div>
          ) : (
            <ArchiveView selectedPostId={selectedPostId} onSelectPost={handleSelectPost} />
          )}
        </div>

        {/* Mobile body */}
        <div className="flex lg:hidden flex-col gap-6 px-5 py-5" style={{ paddingBottom: 96 }}>
          <AdminCalendar
            posts={calendarPosts}
            year={currentYear}
            month={currentMonth}
            selectedPostId={selectedPostId}
            onSelectPost={handleSelectPost}
            onNavigate={handleNavigate}
            isLoading={isLoading}
          />
          <AdminAgenda
            posts={calendarPosts}
            selectedPostId={selectedPostId}
            onSelectPost={handleSelectPost}
          />
          <CrossPostingPanel
            onDeleted={handleDeleted}
            post={selectedPost}
            providers={crossProviders}
            channels={channels}
            onToggle={handleToggleChannel}
            onPublish={handlePublish}
            isPublishing={isPublishing}
            publishResults={publishResults}
          />
          <DraftsTable
            posts={draftPosts}
            selectedPostId={selectedPostId}
            onSelectPost={id => router.push(`/admin/post/${id}`)}
            onDeleted={fetchDrafts}
          />
          <AdminArchive
            onDeleted={handleDeleted}
            posts={archivePosts}
            onSelectPost={id => router.push(`/admin/post/${id}`)}
          />
        </div>

        <AdminBottomNav />
      </div>
    </div>
  )
}
