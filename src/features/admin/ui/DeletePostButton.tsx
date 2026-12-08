'use client'

import { useState } from 'react'
import { deletePost } from '@/features/admin/actions/deletePost'

export function DeletePostButton({ postId, title, onDeleted, className }: {
  postId: string
  title: string
  onDeleted: (id: string) => void
  className?: string
}) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function handleDelete() {
    if (!window.confirm(`Удалить «${title}»? Это действие нельзя отменить.`)) return

    setPending(true)
    setError('')
    try {
      const result = await deletePost(postId)
      if (result.success) onDeleted(postId)
      else setError(result.error ?? 'Не удалось удалить пост')
    } catch {
      setError('Не удалось удалить пост')
    } finally {
      setPending(false)
    }
  }

  return (
    <span className="min-w-0">
      <button type="button" disabled={pending}
        className={`text-red-400 underline underline-offset-2 hover:text-red-300 disabled:opacity-50 ${className ?? ''}`}
        onClick={event => {
          event.stopPropagation()
          void handleDelete()
        }}>
        {pending ? 'Удаление…' : 'Удалить'}
      </button>
      {error && <span role="alert" className="block break-words text-xs text-red-400">{error}</span>}
    </span>
  )
}
