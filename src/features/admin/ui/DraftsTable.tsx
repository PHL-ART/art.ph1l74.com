'use client'


import { DeletePostButton } from './DeletePostButton'
import type { AdminPost } from '@/features/admin/types'
import { deleteDraft } from '@/features/admin/actions/deleteDraft'

interface Props {
  posts: AdminPost[]
  selectedPostId: string | null
  onSelectPost: (id: string) => void
  onDeleted: () => void
}

export function DraftsTable({ posts, selectedPostId, onSelectPost, onDeleted }: Props) {
  
  if (posts.length === 0) {
    return (
      <div>
        <h2 className="font-display font-bold text-base mb-3">Черновики</h2>
        <div className="font-body font-light text-sm" style={{ color: 'rgba(255,255,255,0.4)', padding: '20px 0' }}>
          Нет черновиков
        </div>
      </div>
    )
  }

  return (
    <div>
      <h2 className="font-display font-bold text-base mb-3">Черновики</h2>
      <div style={{ border: '1px solid rgba(255,255,255,0.1)' }}>
        {posts.map(post => {
          const date = post.updatedAt
            ? new Date(post.updatedAt).toLocaleDateString('ru', { day: 'numeric', month: 'short' })
            : '—'
          const isSelected = post.id === selectedPostId
          return (
            <div
              key={post.id}
              style={{
                display: 'grid', gridTemplateColumns: '1fr auto auto',
                gap: 12, padding: '11px 16px', alignItems: 'center',
                borderTop: '1px solid rgba(255,255,255,0.07)',
                background: isSelected ? 'rgba(255,59,48,0.06)' : 'transparent',
                cursor: 'pointer',
              }}
              onClick={() => onSelectPost(post.id)}
            >
              <span className="font-display font-bold text-[14px]" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {post.title || 'Без названия'}
              </span>
              <span className="font-body font-light text-[12px]" style={{ color: 'rgba(255,255,255,0.45)', flexShrink: 0 }}>
                {date}
              </span>
              <DeletePostButton inline action={deleteDraft} postId={post.id} title={post.title} onDeleted={onDeleted} />
            </div>
          )
        })}
      </div>
    </div>
  )
}
