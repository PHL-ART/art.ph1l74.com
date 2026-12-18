'use client'

import { useEffect, useState } from 'react'
import { Pagination, Select, TextInput } from '@mantine/core'
import { ARCHIVE_PAGE_SIZE, type AdminPost, type ArchiveSort, type EditTaxonomy } from '@/features/admin/types'
import { fetchAdminPosts } from '@/features/admin/lib/fetchAdminPosts'
import { AdminArchive, type ArchiveOrder } from './AdminArchive'
import { PostSettingsPanel, type PostPanelContext } from './PostSettingsPanel'
import { PostPanelPlacement } from './PostPanelPlacement'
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
  taxonomy: EditTaxonomy | null
  panelContext: PostPanelContext
}

export function ArchiveView({ selectedPostId, onSelectPost, onDeleted, onBulkUpdated, taxonomy, panelContext }: Props) {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<string | null>(null)
  const [tag, setTag] = useState<string | null>(null)
  const [specialOnly, setSpecialOnly] = useState(false)
  const [page, setPage] = useState(1)
  const [loadedPage, setLoadedPage] = useState(1)
  const [total, setTotal] = useState(0)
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
      const params = new URLSearchParams({ mode: 'archive', status: 'PUBLISHED', search: search.trim(), page: String(page), ...order })
      if (category) params.set('category', category)
      if (tag) params.set('tag', tag)
      if (specialOnly) params.set('format', 'SPECIAL')
      try {
        const data = await fetchAdminPosts<{ posts: AdminPost[]; total: number; page: number }>(params.toString(), controller.signal)
        if (!controller.signal.aborted) {
          setPosts(data.posts)
          setLoadedPage(data.page)
          setTotal(data.total)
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
  }, [search, category, tag, specialOnly, page, order, revision])

  function sortBy(sort: ArchiveSort) {
    resetPage()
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

  function resetPage() {
    clearSelection()
    setNotice('')
    setPage(1)
    setLoading(true)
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
  const filterOptions = (items: NonNullable<EditTaxonomy['tags']> = []) => items.map(item => ({ value: item.slug, label: item.name }))

  return (
    <div className="grid items-start gap-5 px-5 pb-24 pt-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:px-[30px] lg:pb-8 lg:pt-6">
      <div className="grid min-w-0 gap-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <TextInput type="search" label="Заголовок" aria-label="Поиск по заголовку" value={search} disabled={saving}
            onChange={event => { resetPage(); setSearch(event.currentTarget.value) }} placeholder="Найти пост" />
          <Select label="Тег" searchable clearable clearButtonProps={{ 'aria-label': 'Очистить тег' }}
            data={filterOptions(taxonomy?.tags)} value={tag} disabled={saving || !taxonomy} placeholder="Все теги"
            nothingFoundMessage="Теги не найдены" onChange={value => { resetPage(); setTag(value) }} />
          <Select label="Раздел" searchable clearable clearButtonProps={{ 'aria-label': 'Очистить раздел' }}
            data={filterOptions(taxonomy?.categories)} value={category} disabled={saving || !taxonomy} placeholder="Все разделы"
            nothingFoundMessage="Разделы не найдены" onChange={value => { resetPage(); setCategory(value) }} />
          <label className="flex items-center gap-2 text-sm sm:col-span-3">
            <input type="checkbox" checked={specialOnly} disabled={saving}
              onChange={event => { resetPage(); setSpecialOnly(event.currentTarget.checked) }} />
            Только спецпроекты
          </label>
          <Select label="Сортировка" className="sm:col-span-3 lg:hidden" allowDeselect={false}
            data={SORT_OPTIONS.map(({ label }, index) => ({ label, value: String(index) }))}
            value={String(optionIndex)} disabled={saving} onChange={value => {
              if (value === null || Number(value) === optionIndex) return
              resetPage()
              setOrder(SORT_OPTIONS[Number(value)].order)
            }} />
        </div>
        {loadError && (
          <p role="alert" className="text-sm text-[var(--studio-action-text)]">
            {loadError}{' '}
            <button type="button" className="underline" onClick={() => setRevision(current => current + 1)}>Повторить</button>
          </p>
        )}
        {loading && posts.length === 0 && <p role="status" className="text-sm text-white/65">Загрузка…</p>}
        {!loading && !loadError && posts.length === 0 && <p className="text-sm text-white/65">{search.trim() || category || tag ? 'По этому запросу ничего не найдено' : 'Опубликованных материалов пока нет'}</p>}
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
          {total > ARCHIVE_PAGE_SIZE && <Pagination className="mt-4"
            total={Math.ceil(total / ARCHIVE_PAGE_SIZE)} value={loadedPage} disabled={selectionDisabled}
            boundaries={1} siblings={0} getItemProps={number => ({ 'aria-label': `Страница ${number}` })}
            onChange={number => { clearSelection(); setNotice(''); setLoading(true); setPage(number) }} />}
        </div>}
      </div>
      <div className={`${hasSelection ? 'contents' : ''} lg:sticky lg:top-6 lg:block`}>
        {hasSelection ? (
          <ArchiveBulkEdit postIds={bulkIds} disabled={loading || !!loadError} busy={saving} onBusyChange={setSaving}
            mobileOpen={mobileBulkOpen} onMobileClose={() => setMobileBulkOpen(false)} onSaved={handleBulkSaved} />
        ) : (
          <PostPanelPlacement selected={!!selectedPost} onClose={() => selectedPost && onSelectPost(selectedPost.id)}>
            <PostSettingsPanel key={selectedPost?.id} {...panelContext} post={selectedPost} onDeleted={handleDeleted}
              onClose={selectedPost ? () => onSelectPost(selectedPost.id) : undefined}
              onTagsSaved={(id, tags) => {
                setPosts(current => current.map(post => post.id === id ? { ...post, tags } : post))
                panelContext.onTagsSaved(id, tags)
                if (tag) setRevision(current => current + 1)
              }}
              onLinksSaved={() => { panelContext.onLinksSaved(); setRevision(current => current + 1) }} />
          </PostPanelPlacement>
        )}
      </div>
    </div>
  )
}
