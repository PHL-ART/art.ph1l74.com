'use client'

import { DeletePostButton } from './DeletePostButton'

import { useMediaBaseUrl } from '@/features/media/ui/MediaBaseProvider'
import { getMediaUrl } from '@/shared/lib/mediaUrl'
import type { AdminPost } from '@/features/admin/types'

interface Props {
  posts: AdminPost[]
  onSelectPost?: (id: string) => void
  selectedPostId?: string | null
  hideTitle?: boolean
  onDeleted: (id: string) => void
}

function CoverThumb({ post, size }: { post: AdminPost; size: number }) {
  const mediaBase = useMediaBaseUrl()
  const src = post.coverImageKey ? getMediaUrl(post.coverImageKey, mediaBase) : null
  return (
    <div style={{ width: size, height: size, flexShrink: 0, backgroundSize: 'cover', backgroundPosition: 'center', backgroundImage: src ? `url(${src})` : undefined, background: src ? undefined : 'linear-gradient(135deg,#ff3b30,#7a1d18)', border: '1px solid rgba(255,255,255,0.14)' }} />
  )
}

const HEADER_CELLS = ['материал', 'раздел', 'дата', 'каналы', 'охват']

function ChannelBadges() {
  return (
    <div className="flex gap-1">
      {['VK', 'TG'].map(channel => (
        <span key={channel} className="border border-white/20 px-1.5 py-0.5 font-nav text-[10px] font-bold text-white/70">{channel}</span>
      ))}
    </div>
  )
}

export function AdminArchive({ posts, onSelectPost, selectedPostId, hideTitle, onDeleted }: Props) {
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
              {HEADER_CELLS.map(cell => (
                <th scope="col" key={cell} className={`px-2 py-3 first:pl-4 ${cell === 'охват' ? 'text-right' : ''}`}>{cell}</th>
              ))}
              <th scope="col" className="w-[84px]"><span className="sr-only">Действия</span></th>
            </tr>
          </thead>
          <tbody>
            {posts.map(post => (
              <tr key={post.id} onClick={() => onSelectPost?.(post.id)}
                className={`border-t border-white/[0.07] ${onSelectPost ? 'cursor-pointer hover:bg-white/[0.03]' : ''} ${selectedPostId === post.id ? 'bg-[#ff3b30]/10' : ''}`}>
                <td className="py-3 pl-4 pr-2">
                  <div className="flex items-center gap-3">
                    <CoverThumb post={post} size={38} />
                    <button type="button" className="text-left font-display text-sm font-bold" onClick={event => {
                      event.stopPropagation()
                      onSelectPost?.(post.id)
                    }}>{post.title || 'Без названия'}</button>
                  </div>
                </td>
                <td className="px-2 font-nav text-[11px] font-bold uppercase text-[#ff3b30]">{post.categories[0]?.name ?? '—'}</td>
                <td className="px-2 text-sm text-white/70">{post.publishedAt ? new Date(post.publishedAt).toLocaleDateString('ru', { day: 'numeric', month: 'long', year: 'numeric' }) : '—'}</td>
                <td className="px-2"><ChannelBadges /></td>
                <td className="px-2 text-right text-sm tabular-nums text-white/60">{post.viewCount.toLocaleString('ru')}</td>
                <td className="pr-3"><DeletePostButton inline postId={post.id} title={post.title} onDeleted={onDeleted} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile list */}
      <div className="lg:hidden flex flex-col gap-2.5">
        {posts.map(post => {
          const date = post.publishedAt
            ? new Date(post.publishedAt).toLocaleDateString('ru', { day: 'numeric', month: 'long' })
            : '—'
          const isSelected = post.id === selectedPostId
          return (
            <div
              key={post.id}
              onClick={() => onSelectPost?.(post.id)}
              style={{
                display: 'flex', alignItems: 'center', gap: 12,
                background: isSelected ? 'rgba(255,59,48,0.06)' : 'rgba(255,255,255,0.03)',
                border: '1px solid rgba(255,255,255,0.1)', padding: '11px 13px',
                cursor: onSelectPost ? 'pointer' : undefined,
              }}
            >
              <CoverThumb post={post} size={44} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="font-display font-bold text-[14px]" style={{ lineHeight: 1.15, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{post.title}</div>
                <div className="flex items-center gap-2 mt-1">
                  <span className="font-nav font-bold text-[9px] tracking-[0.05em] uppercase" style={{ color: '#ff5a4a' }}>{post.categories[0]?.name ?? '—'}</span>
                  <span className="font-body font-light text-[11px]" style={{ color: 'rgba(255,255,255,0.5)' }}>{date}</span>
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 5, flexShrink: 0 }}>
                <span className="font-display font-bold text-[13px]" style={{ color: 'rgba(255,255,255,0.5)' }}>{post.viewCount.toLocaleString('ru')}</span>
                <ChannelBadges />
                <DeletePostButton postId={post.id} title={post.title} onDeleted={onDeleted} inline />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
