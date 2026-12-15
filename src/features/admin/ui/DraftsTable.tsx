'use client'

import type { ColumnDef } from '@tanstack/react-table'
import { DeletePostButton } from './DeletePostButton'
import { StudioTable } from './StudioTable'
import type { AdminPost } from '@/features/admin/types'
import { deleteDraft } from '@/features/admin/actions/deleteDraft'

export function DraftsTable({ posts, selectedPostId, onSelectPost, onDeleted }: {
  posts: AdminPost[]
  selectedPostId: string | null
  onSelectPost: (id: string) => void
  onDeleted: () => void
}) {
  const columns: ColumnDef<AdminPost>[] = [
    { accessorKey: 'title', header: 'Материал', cell: ({ row }) => <button type="button" className="text-left text-sm font-bold hover:underline"
      onClick={event => { event.stopPropagation(); onSelectPost(row.id) }}>{row.original.title || 'Без названия'}</button> },
    { accessorKey: 'updatedAt', header: 'Изменён', cell: ({ row }) => {
      const date = row.original.updatedAt
      return <span className="whitespace-nowrap text-xs text-white/65">{date ? new Date(date).toLocaleDateString('ru', { day: 'numeric', month: 'short' }) : '—'}</span>
    } },
    { id: 'actions', header: () => <span className="sr-only">Действия</span>, cell: ({ row }) =>
      <DeletePostButton inline action={deleteDraft} postId={row.id} title={row.original.title} onDeleted={onDeleted} /> },
  ]
  return <section className="min-w-0">
    <h2 className="mb-3 text-base font-bold">Черновики</h2>
    {posts.length ? <StudioTable rows={posts} columns={columns} selectedId={selectedPostId} onSelect={onSelectPost} />
      : <p className="py-4 text-sm text-white/65">Нет черновиков</p>}
  </section>
}
