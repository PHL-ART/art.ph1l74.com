'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useSelector, useDispatch } from 'react-redux'
import type { RootState, AppDispatch } from '@/shared/store'
import { setMonth, setSelectedPostId, setChannelOverride } from '@/features/admin/model/adminSlice'
import type { AdminPost, EditTaxonomy } from '@/features/admin/types'
import type { SourcePlatform } from '@/features/editor/ui/SourceLinksEditor'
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
import { PostPanelPlacement } from './PostPanelPlacement'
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
  const [taxonomy, setTaxonomy] = useState<EditTaxonomy | null>(null)
  const [sourcePlatforms, setSourcePlatforms] = useState<SourcePlatform[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [overviewError, setOverviewError] = useState('')
  const [draftsError, setDraftsError] = useState('')
  const [isPublishing, setIsPublishing] = useState(false)
  const [publishResults, setPublishResults] = useState<CrossPostResult[] | null>(null)
  const overviewRequest = useRef(0)

  const fetchOverview = useCallback(async (signal?: AbortSignal) => {
    const request = ++overviewRequest.current
    const isCurrent = () => !signal?.aborted && request === overviewRequest.current
    setIsLoading(true)
    setOverviewError('')
    try {
      const data = await fetchAdminPosts<{ calendarPosts: AdminPost[]; archivePosts: AdminPost[] }>(
        `year=${currentYear}&month=${currentMonth}`, signal,
      )
      if (!isCurrent()) return
      setCalendarPosts(data.calendarPosts)
      setArchivePosts(data.archivePosts)
    } catch (error) {
      if (isCurrent()) setOverviewError((error as Error).message)
    } finally {
      if (isCurrent()) setIsLoading(false)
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
    const request = new AbortController()
    fetch('/api/admin/services', { signal: request.signal })
      .then(async response => {
        if (!response.ok) throw new Error('Не удалось загрузить площадки.')
        const { services } = await response.json() as { services: (SourcePlatform & { slug: string; configured: boolean })[] }
        if (request.signal.aborted) return
        setSourcePlatforms(services)
        setCrossProviders(services.filter(service => service.configured))
      })
      .catch(error => { if (!request.signal.aborted) setOverviewError(error.message) })
    fetchAdminPosts<EditTaxonomy>('mode=taxonomy', request.signal)
      .then(data => { if (!request.signal.aborted) setTaxonomy(data) })
      .catch(error => { if (!request.signal.aborted) setOverviewError(error.message) })
    return () => request.abort()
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

  function closePanel() {
    dispatch(setSelectedPostId(null))
    setPublishResults(null)
  }

  function updateTags(id: string, tags: NonNullable<AdminPost['tags']>) {
    const update = (posts: AdminPost[]) => posts.map(post => post.id === id ? { ...post, tags } : post)
    setCalendarPosts(update)
    setArchivePosts(update)
    setDraftPosts(update)
    void fetchOverview()
  }

  const panelContext = {
    tagOptions: taxonomy?.tags ?? [],
    sourcePlatforms,
    onTagsSaved: updateTags,
    onLinksSaved: () => { void fetchOverview() },
  }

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
        {overviewError && <p role="alert" className="mx-5 mt-4 text-sm text-[var(--studio-action-text)]">Календарь и архив. {overviewError}</p>}
        {draftsError && <p role="alert" className="mx-5 mt-4 text-sm text-[var(--studio-action-text)]">Черновики. {draftsError}</p>}

        {currentView === 'overview' ? (
          <div className="grid items-start gap-6 px-5 pb-24 pt-5 lg:grid-cols-[minmax(0,1fr)_minmax(17rem,21rem)] lg:px-[30px] lg:py-6">
            <div className="grid min-w-0 gap-6">
              <AdminCalendar posts={calendarPosts} year={currentYear} month={currentMonth}
                selectedPostId={selectedPostId} onSelectPost={handleSelectPost} onNavigate={handleNavigate} isLoading={isLoading} />
              <div className="lg:hidden"><AdminAgenda posts={calendarPosts} selectedPostId={selectedPostId} onSelectPost={handleSelectPost} /></div>
              <div className="grid items-start gap-[22px] 2xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                <DraftsTable posts={draftPosts} selectedPostId={selectedPostId}
                  onSelectPost={id => router.push(`/admin/post/${id}`)} onDeleted={fetchDrafts} />
                <AdminArchive posts={archivePosts} onDeleted={handleDeleted} hidePlatforms
                  selectedPostId={selectedPostId} onSelectPost={handleSelectPost} />
              </div>
            </div>
            <div className="lg:sticky lg:top-6">
              <PostPanelPlacement selected={!!selectedPost} onClose={closePanel}>
                <CrossPostingPanel {...panelContext} post={selectedPost} providers={crossProviders} channels={channels}
                  onToggle={handleToggleChannel} onPublish={handlePublish} onDeleted={handleDeleted}
                  onClose={selectedPost ? closePanel : undefined} isPublishing={isPublishing} publishResults={publishResults} />
              </PostPanelPlacement>
            </div>
          </div>
        ) : (
          <ArchiveView taxonomy={taxonomy} panelContext={panelContext}
            selectedPostId={selectedPostId} onSelectPost={handleSelectPost} onDeleted={handleDeleted}
            onBulkUpdated={() => { void fetchOverview() }} />
        )}

        <AdminBottomNav />
      </div>
    </div>
  )
}
