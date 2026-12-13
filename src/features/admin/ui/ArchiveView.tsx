'use client'

import { useEffect, useState } from 'react'
import { ARCHIVE_POST_LIMIT, type AdminPost, type ArchiveSort } from '@/features/admin/types'
import { fetchAdminPosts } from '@/features/admin/lib/fetchAdminPosts'
import { AdminArchive, type ArchiveOrder } from './AdminArchive'
import { PostSettingsPanel } from './PostSettingsPanel'
import { ArchiveBulkEdit } from './ArchiveBulkEdit'

const SORT_OPTIONS: { label: string; order: ArchiveOrder }[] = [
  { label: 'Сначала новые', order: { sort: 'publishedAt', direction: 'desc' } },
  { label: 'Сначала старые', order: { sort: 'publishedAt', direction: 'asc' } },
  { label: 'По названию, А–Я', order: { sort: 'title', direction: 'asc' } },
  { label: 'По названию, Я–А', order: { sort: 'title', direction: 'desc' } },
  { label: 'Больше просмотров', order: { sort: 'viewCount', direction: 'desc' } },
  { label: 'Меньше просмотров', order: { sort: 'viewCount', direction: 'asc' } },
]

interface Props {
  selectedPostId: string | null
  onSelectPost: (id: string) => void
  onDeleted: (id: string) => void
  onBulkUpdated: () => void
}

export function ArchiveView({ selectedPostId, onSelectPost, onDeleted, onBulkUpdated }: Props) {
  const [search, setSearch] = useState('')
  const [order, setOrder] = useState<ArchiveOrder>(SORT_OPTIONS[0].order)
  const [posts, setPosts] = useState<AdminPost[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [revision, setRevision] = useState(0)
  const [checked, setChecked] = useState<Set<string>>(new Set())
  const [saving, setSaving] = useState(false)
  const [mobileBulkOpen, setMobileBulkOpen] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setLoadError('')
    const timer = setTimeout(async () => {
      const params = new URLSearchParams({ mode: 'archive', status: 'PUBLISHED', search: search.trim(), ...order })
      try {
        const data = await fetchAdminPosts<{ posts: AdminPost[] }>(params.toString(), controller.signal)
        if (!controller.signal.aborted) {
          setPosts(data.posts)
          setChecked(current => new Set(data.posts.filter(post => current.has(post.id)).map(post => post.id)))
        }
      } catch (error) {
        if (!controller.signal.aborted) setLoadError((error as Error).message)
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }, search ? 300 : 0)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [search, order, revision])

  function sortBy(sort: ArchiveSort) {
    setLoading(true)
    setOrder(previous => ({
      sort,
      direction: previous.sort === sort
        ? (previous.direction === 'asc' ? 'desc' : 'asc')
        : (sort === 'title' ? 'asc' : 'desc'),
    }))
  }

  function handleDeleted(id: string) {
    setPosts(current => current.filter(post => post.id !== id))
    toggleChecked(id, false)
    onDeleted(id)
    setRevision(current => current + 1)
  }

  function toggleChecked(id: string, selected: boolean) {
    setNotice('')
    setChecked(current => {
      const next = new Set(current)
      if (selected) next.add(id)
      else next.delete(id)
      return next
    })
  }

  function clearSelection() {
    setChecked(new Set())
    setMobileBulkOpen(false)
  }

  function handleBulkSaved(count: number) {
    clearSelection()
    setNotice(`Обновлено материалов: ${count}`)
    setLoading(true)
    setRevision(current => current + 1)
    onBulkUpdated()
  }

  const bulkIds = posts.filter(post => checked.has(post.id)).map(post => post.id)
  const hasSelection = bulkIds.length > 0
  const selectionDisabled = loading || saving || !!loadError
  const selectedPost = posts.find(post => post.id === selectedPostId) ?? null
  const optionIndex = SORT_OPTIONS.findIndex(option => option.order.sort === order.sort && option.order.direction === order.direction)

  return (
    <div className="grid items-start gap-5 px-5 pb-24 pt-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:px-[30px] lg:pb-8 lg:pt-6">
      <div className="grid min-w-0 gap-4">
        <div className="grid gap-3">
          <input type="search" aria-label="Поиск по заголовку" value={search} disabled={saving}
            onChange={event => {
              clearSelection()
              setNotice('')
              setLoading(true)
              setSearch(event.target.value)
            }} placeholder="Поиск по заголовку…"
            className="min-h-11 w-full border border-white/15 bg-[#1a1617] px-3 text-sm text-white placeholder:text-white/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-400" />
          <label className="grid gap-1 text-sm text-white/75 lg:hidden">
            Сортировка
            <select value={optionIndex} disabled={saving} onChange={event => {
              setLoading(true)
              setOrder(SORT_OPTIONS[Number(event.target.value)].order)
            }}
              className="min-h-11 border border-white/15 bg-[#1a1617] px-3 text-white">
              {SORT_OPTIONS.map(({ label }, index) => <option key={label} value={index}>{label}</option>)}
            </select>
          </label>
        </div>
        {loadError && (
          <p role="alert" className="text-sm text-red-400">
            {loadError}{' '}
            <button type="button" className="underline" onClick={() => setRevision(current => current + 1)}>Повторить</button>
          </p>
        )}
        {loading && posts.length === 0 && <p role="status" className="text-sm text-white/65">Загрузка…</p>}
        {!loading && !loadError && posts.length === 0 && <p className="text-sm text-white/65">{search.trim() ? 'По этому запросу ничего не найдено' : 'Опубликованных материалов пока нет'}</p>}
        {notice && <p role="status" className="text-sm text-white/80">{notice}</p>}
        {hasSelection && <div className="sticky top-0 z-20 flex flex-wrap items-center gap-x-4 gap-y-1 border border-white/10 bg-[#181415] px-3 py-1 text-sm">
          <p aria-live="polite">Выбрано {bulkIds.length}</p>
          <button type="button" disabled={saving} className="min-h-10 underline underline-offset-4 disabled:opacity-50"
            onClick={clearSelection}>Снять выделение</button>
          <button type="button" disabled={selectionDisabled} className="min-h-10 bg-[var(--studio-action)] px-3 text-white disabled:opacity-50 lg:hidden"
            onClick={() => setMobileBulkOpen(true)}>Изменить</button>
        </div>}
        {posts.length > 0 && <div aria-busy={loading}>
          <AdminArchive posts={posts} hideTitle order={order} onSort={saving ? undefined : sortBy}
            selectedPostId={hasSelection ? null : selectedPostId} onSelectPost={onSelectPost} onDeleted={handleDeleted}
            selection={{
              ids: checked, disabled: selectionDisabled, onToggle: toggleChecked,
              onToggleAll: selected => {
                setNotice('')
                if (!selected) setMobileBulkOpen(false)
                setChecked(new Set(selected ? posts.map(post => post.id) : []))
              },
            }} />
          {posts.length === ARCHIVE_POST_LIMIT && <p className="mt-3 text-sm text-white/65">Показано до {ARCHIVE_POST_LIMIT} материалов. Уточните заголовок, чтобы сузить список.</p>}
        </div>}
      </div>
      <div className={`${hasSelection ? 'contents' : 'hidden'} lg:sticky lg:top-6 lg:block`}>
        {hasSelection ? (
          <ArchiveBulkEdit postIds={bulkIds} disabled={loading || !!loadError} busy={saving} onBusyChange={setSaving}
            mobileOpen={mobileBulkOpen} onMobileClose={() => setMobileBulkOpen(false)} onSaved={handleBulkSaved} />
        ) : (
          <div className="max-h-[calc(100dvh-3rem)] overflow-y-auto">
            <PostSettingsPanel post={selectedPost} onDeleted={handleDeleted}
              onClose={selectedPost ? () => onSelectPost(selectedPost.id) : undefined} />
          </div>
        )}
      </div>
    </div>
  )
}
