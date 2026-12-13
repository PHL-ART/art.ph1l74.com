'use client'

import Link from 'next/link'
import { DeletePostButton } from './DeletePostButton'

import { useMediaBaseUrl } from '@/features/media/ui/MediaBaseProvider'
import { getMediaUrl } from '@/shared/lib/mediaUrl'
import type { AdminPost, ArchiveSort } from '@/features/admin/types'
import { getPostPlatforms } from '@/features/admin/lib/getPostPlatforms'

export interface ArchiveOrder {
  sort: ArchiveSort
  direction: 'asc' | 'desc'
}

const HEADER_CELLS = [
  { label: 'Материал', sort: 'title' },
  { label: 'Раздел' },
  { label: 'Дата', sort: 'publishedAt' },
  { label: 'Площадки' },
  { label: 'Просмотры', sort: 'viewCount' },
] as const

interface Props {
  posts: AdminPost[]
  onSelectPost?: (id: string) => void
  selectedPostId?: string | null
  hideTitle?: boolean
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

const checkboxClass = 'size-4 shrink-0 accent-[#d4372d] disabled:opacity-50'

function PostCheckbox({ post, selection }: { post: AdminPost; selection: NonNullable<Props['selection']> }) {
  return <input type="checkbox" className={checkboxClass}
    aria-label={`Выбрать: ${post.title || 'Без названия'}`}
    checked={selection.ids.has(post.id)} disabled={selection.disabled}
    onClick={event => event.stopPropagation()}
    onChange={event => selection.onToggle(post.id, event.target.checked)} />
}

function PostTags({ post }: { post: AdminPost }) {
  return post.tags?.length ? <p className="mt-1 break-words text-xs text-white/65">{post.tags.map(tag => tag.name).join(' · ')}</p> : null
}

function CoverThumb({ post, size }: { post: AdminPost; size: number }) {
  const mediaBase = useMediaBaseUrl()
  const src = post.coverImageKey ? getMediaUrl(post.coverImageKey, mediaBase) : null
  return (
    <div style={{ width: size, height: size, flexShrink: 0, backgroundSize: 'cover', backgroundPosition: 'center', backgroundImage: src ? `url(${src})` : undefined, background: src ? undefined : 'linear-gradient(135deg,#ff3b30,#7a1d18)', border: '1px solid rgba(255,255,255,0.14)' }} />
  )
}

function PostPlatforms({ post }: { post: AdminPost }) {
  const platforms = getPostPlatforms(post)
  if (!platforms.length) return <span aria-label="Нет сохранённых ссылок">—</span>
  return (
    <span>{platforms.map(platform => platform.social.name).join(', ')}</span>
  )
}

export function AdminArchive({ posts, onSelectPost, selectedPostId, hideTitle, onDeleted, order, onSort, selection }: Props) {
  const allChecked = !!selection && posts.length > 0 && posts.every(post => selection.ids.has(post.id))
  const mixed = !!selection && !allChecked && posts.some(post => selection.ids.has(post.id))
  const toggleAll = selection && {
    type: 'checkbox' as const,
    checked: allChecked,
    disabled: selection.disabled,
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => selection.onToggleAll(event.target.checked),
    ref: (element: HTMLInputElement | null) => { if (element) element.indeterminate = mixed },
    className: checkboxClass,
  }
  return (
    <div>
      {!hideTitle && (
        <div className="flex items-baseline justify-between mb-3">
          <h2 className="font-display font-bold text-base m-0">Архив постов</h2>
          <span className="font-nav font-bold text-[10px] tracking-[0.07em] uppercase" style={{ color: 'rgba(255,255,255,0.45)' }}>
            {posts.length} материал{posts.length === 1 ? '' : posts.length < 5 ? 'а' : 'ов'}
          </span>
        </div>
      )}

      <div className="hidden overflow-x-auto border border-white/10 lg:block">
        <table className="w-full border-collapse text-left">
          <thead className="bg-white/[0.04] font-nav text-[10px] font-bold uppercase tracking-wider text-white/55">
            <tr>
              {toggleAll && <th scope="col" className="w-10 pl-4">
                <input {...toggleAll} aria-label="Выбрать все показанные материалы" />
              </th>}
              {HEADER_CELLS.map(cell => {
                const sort = 'sort' in cell ? cell.sort : undefined
                const active = sort && order?.sort === sort
                return (
                  <th scope="col" key={cell.label}
                    aria-sort={active ? (order.direction === 'asc' ? 'ascending' : 'descending') : undefined}
                    className={`px-2 py-3 first:pl-4 ${sort === 'viewCount' ? 'text-right' : ''}`}>
                    {sort && onSort ? (
                      <button type="button" className="whitespace-nowrap uppercase hover:text-white" onClick={() => onSort(sort)}>
                        {cell.label} <span aria-hidden="true">{active ? (order.direction === 'asc' ? '↑' : '↓') : '↕'}</span>
                      </button>
                    ) : cell.label}
                  </th>
                )
              })}
              <th scope="col" className="w-[84px]"><span className="sr-only">Действия</span></th>
            </tr>
          </thead>
          <tbody>
            {posts.map(post => (
              <tr key={post.id} onClick={() => onSelectPost?.(post.id)}
                className={`border-t border-white/[0.07] ${onSelectPost ? 'cursor-pointer hover:bg-white/[0.03]' : ''} ${selectedPostId === post.id || selection?.ids.has(post.id) ? 'bg-[#ff3b30]/10' : ''}`}>
                {selection && <td className="pl-4"><PostCheckbox post={post} selection={selection} /></td>}
                <td className="py-3 pl-4 pr-2">
                  <div className="flex items-center gap-3">
                    <CoverThumb post={post} size={38} />
                    <div className="min-w-0">
                      <button type="button" aria-pressed={order ? selectedPostId === post.id : undefined} className="break-words text-left font-display text-sm font-bold hover:underline" onClick={event => {
                        event.stopPropagation()
                        onSelectPost?.(post.id)
                      }}>{post.title || 'Без названия'}</button>
                      <PostTags post={post} />
                    </div>
                  </div>
                </td>
                <td className="px-2 text-sm text-white/75">{post.categories.map(category => category.name).join(', ') || '—'}</td>
                <td className="px-2 text-sm text-white/70">{post.publishedAt ? new Date(post.publishedAt).toLocaleDateString('ru', { day: 'numeric', month: 'long', year: 'numeric' }) : '—'}</td>
                <td className="px-2 text-sm text-white/70"><PostPlatforms post={post} /></td>
                <td className="px-2 text-right text-sm tabular-nums text-white/60">{post.viewCount.toLocaleString('ru')}</td>
                <td className="pr-3"><DeletePostButton inline postId={post.id} title={post.title} onDeleted={onDeleted} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile list */}
      <div className="lg:hidden flex flex-col gap-2.5">
        {toggleAll && <label className="flex min-h-11 items-center gap-3 text-sm text-white/75">
          <input {...toggleAll} /> Выбрать все показанные материалы
        </label>}
        {posts.map(post => {
          const date = post.publishedAt
            ? new Date(post.publishedAt).toLocaleDateString('ru', { day: 'numeric', month: 'long' })
            : '—'
          const isSelected = post.id === selectedPostId || selection?.ids.has(post.id)
          return (
            <div
              key={post.id}
              style={{
                display: 'flex', alignItems: 'center', gap: 12,
                background: isSelected ? 'rgba(255,59,48,0.06)' : 'rgba(255,255,255,0.03)',
                border: '1px solid rgba(255,255,255,0.1)', padding: '11px 13px',
                cursor: onSelectPost ? 'pointer' : undefined,
              }}
            >
              {selection && <PostCheckbox post={post} selection={selection} />}
              <CoverThumb post={post} size={36} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <Link href={`/admin/post/${post.id}`} aria-label={`Редактировать: ${post.title || 'Без названия'}`}
                  className="inline-flex min-h-8 max-w-full items-center break-words font-display text-sm font-bold hover:underline">{post.title || 'Без названия'}</Link>
                <div className="flex items-center gap-2 mt-1">
                  <span className="font-nav font-bold text-[9px] tracking-[0.05em] uppercase" style={{ color: '#ff5a4a' }}>{post.categories[0]?.name ?? '—'}</span>
                  <span className="font-body font-light text-[11px]" style={{ color: 'rgba(255,255,255,0.5)' }}>{date}</span>
                </div>
                <PostTags post={post} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 5, flexShrink: 0 }}>
                <span className="font-display font-bold text-[13px]" style={{ color: 'rgba(255,255,255,0.5)' }}>{post.viewCount.toLocaleString('ru')}</span>
                <span className="max-w-28 break-words text-right text-xs text-white/70"><PostPlatforms post={post} /></span>
                <DeletePostButton postId={post.id} title={post.title} onDeleted={onDeleted} inline />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
