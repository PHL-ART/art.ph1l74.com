'use client'

import Link from 'next/link'
import { Badge, Checkbox } from '@mantine/core'
import type { ColumnDef } from '@tanstack/react-table'
import { useMediaBaseUrl } from '@/features/media/ui/MediaBaseProvider'
import { getMediaUrl } from '@/shared/lib/mediaUrl'
import type { AdminPost, ArchiveSort } from '@/features/admin/types'
import { getPostPlatforms } from '@/features/admin/lib/getPostPlatforms'
import { DeletePostButton } from './DeletePostButton'
import { StudioTable } from './StudioTable'

export interface ArchiveOrder {
  sort: ArchiveSort
  direction: 'asc' | 'desc'
}

interface Props {
  posts: AdminPost[]
  onSelectPost: (id: string) => void
  selectedPostId?: string | null
  hideTitle?: boolean
  hidePlatforms?: boolean
  onDeleted: (id: string) => void
  order?: ArchiveOrder
  onSort?: (sort: ArchiveSort) => void
  selection?: {
    ids: ReadonlySet<string>
    disabled: boolean
    onToggle: (id: string, checked: boolean) => void
    onToggleAll: (checked: boolean) => void
  }
}

function PostTags({ post }: { post: AdminPost }) {
  return post.tags?.length ? <div className="mt-1 flex flex-wrap gap-1">
    {post.tags.map(tag => <Badge key={tag.id ?? tag.name} size="xs" color="dark.3" variant="outline">{tag.name}</Badge>)}
  </div> : null
}

function CoverThumb({ post }: { post: AdminPost }) {
  const mediaBase = useMediaBaseUrl()
  const src = post.coverImageKey ? getMediaUrl(post.coverImageKey, mediaBase) : null
  return <div aria-hidden="true" className="size-[38px] shrink-0 border border-white/15 bg-white/5 bg-cover bg-center"
    style={src ? { backgroundImage: `url(${src})` } : undefined} />
}

function PostPlatforms({ post }: { post: AdminPost }) {
  const platforms = getPostPlatforms(post)
  return platforms.length ? <span className="break-words">{platforms.map(platform => platform.social.name).join(', ')}</span>
    : <span aria-label="Нет сохранённых ссылок">—</span>
}

function Actions({ post, onDeleted }: { post: AdminPost; onDeleted: Props['onDeleted'] }) {
  return <div className="flex items-center justify-end gap-1">
    <Link href={`/admin/post/${post.id}`} aria-label={`Редактировать: ${post.title || 'Без названия'}`} title="Редактировать"
      onClick={event => event.stopPropagation()}
      className="grid size-8 shrink-0 place-items-center text-white/55 hover:text-white">
      <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="m4 20 4.5-1 11-11a2.1 2.1 0 0 0-3-3l-11 11L4 20Zm10-13 3 3" />
      </svg>
    </Link>
    <DeletePostButton inline postId={post.id} title={post.title} onDeleted={onDeleted} />
  </div>
}

function postDate(post: AdminPost, short = false) {
  return post.publishedAt ? new Date(post.publishedAt).toLocaleDateString('ru', {
    day: 'numeric', month: 'long', year: short ? undefined : 'numeric',
  }) : '—'
}

export function AdminArchive({ posts, onSelectPost, selectedPostId, hideTitle, hidePlatforms, onDeleted, order, onSort, selection }: Props) {
  const allChecked = !!selection && posts.length > 0 && posts.every(post => selection.ids.has(post.id))
  const mixed = !!selection && !allChecked && posts.some(post => selection.ids.has(post.id))
  const toggleAll = selection && {
    checked: allChecked,
    indeterminate: mixed,
    disabled: selection.disabled,
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => selection.onToggleAll(event.currentTarget.checked),
  }

  function postCheckbox(post: AdminPost) {
    return selection && <Checkbox size="xs" aria-label={`Выбрать: ${post.title || 'Без названия'}`}
      checked={selection.ids.has(post.id)} disabled={selection.disabled}
      onClick={event => event.stopPropagation()}
      onChange={event => selection.onToggle(post.id, event.currentTarget.checked)} />
  }

  function title(post: AdminPost) {
    return <button type="button" aria-pressed={selectedPostId === post.id}
      className="break-words text-left text-sm font-bold hover:underline" onClick={event => {
        event.stopPropagation()
        onSelectPost(post.id)
      }}>{post.title || 'Без названия'}</button>
  }

  function sortHeader(label: string, id: ArchiveSort) {
    return onSort ? <button type="button" className="whitespace-nowrap uppercase hover:text-white" onClick={() => onSort(id)}>
      {label} <span aria-hidden="true">{order?.sort === id ? order.direction === 'asc' ? '↑' : '↓' : '↕'}</span>
    </button> : label
  }

  const columns: ColumnDef<AdminPost>[] = [
    { accessorKey: 'title', header: () => sortHeader('Материал', 'title'), cell: ({ row: { original: post } }) =>
      <div className="flex min-w-32 items-center gap-3">
        <CoverThumb post={post} />
        <div className="min-w-0">{title(post)}<PostTags post={post} /></div>
      </div> },
    { id: 'category', header: 'Раздел', cell: ({ row }) => <span className="text-sm text-white/75">{row.original.categories.map(item => item.name).join(', ') || '—'}</span> },
    { accessorKey: 'publishedAt', header: () => sortHeader('Дата', 'publishedAt'), cell: ({ row }) => <span className="text-sm text-white/70">{postDate(row.original)}</span> },
    { accessorKey: 'viewCount', header: () => sortHeader('Просмотры', 'viewCount'), cell: ({ row }) => <span className="text-sm tabular-nums text-white/65">{row.original.viewCount.toLocaleString('ru')}</span> },
    { id: 'actions', header: () => <span className="sr-only">Действия</span>, cell: ({ row }) => <Actions post={row.original} onDeleted={onDeleted} /> },
  ]
  if (!hidePlatforms) columns.splice(3, 0, {
    id: 'platforms', header: 'Площадки', cell: ({ row }) => <span className="text-sm text-white/70"><PostPlatforms post={row.original} /></span>,
  })
  if (toggleAll) columns.unshift({
    id: 'select', header: () => <Checkbox size="xs" {...toggleAll} aria-label="Выбрать все показанные материалы" />,
    cell: ({ row }) => postCheckbox(row.original),
  })

  return <div className="min-w-0">
    {!hideTitle && <div className="mb-3 flex items-baseline justify-between gap-2">
      <h2 className="text-base font-bold">Архив постов</h2>
      <span className="text-xs text-white/60">{posts.length}</span>
    </div>}
    <StudioTable rows={posts} columns={columns} onSelect={onSelectPost} selectedId={selectedPostId}
      checkedIds={selection?.ids} className="hidden lg:block"
      sorting={order ? [{ id: order.sort, desc: order.direction === 'desc' }] : undefined} />
    <div className="flex flex-col gap-2.5 lg:hidden">
      {toggleAll && <Checkbox size="xs" {...toggleAll} label="Выбрать все показанные материалы" />}
      {posts.map(post => <div key={post.id} className={`flex items-center gap-2.5 border border-white/10 p-2.5
        ${post.id === selectedPostId || selection?.ids.has(post.id) ? 'bg-[var(--studio-action-muted)]' : 'bg-white/[0.03]'}`}>
        {postCheckbox(post)}
        <CoverThumb post={post} />
        <div className="min-w-0 flex-1">
          {title(post)}
          <div className="mt-1 flex flex-wrap gap-x-2 text-xs text-white/65">
            <span>{post.categories[0]?.name ?? '—'}</span><span>{postDate(post, true)}</span>
          </div>
          <PostTags post={post} />
          {!hidePlatforms && <div className="mt-1 text-xs text-white/65"><PostPlatforms post={post} /></div>}
        </div>
        <div className="grid justify-items-end gap-1">
          <span className="text-xs tabular-nums text-white/65">{post.viewCount.toLocaleString('ru')}</span>
          <Actions post={post} onDeleted={onDeleted} />
        </div>
      </div>)}
    </div>
  </div>
}
