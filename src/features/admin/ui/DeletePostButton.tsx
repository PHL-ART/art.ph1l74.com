'use client'

import { useState } from 'react'
import { deletePost } from '@/features/admin/actions/deletePost'
import { ConfirmDeleteDialog } from '@/shared/ui/ConfirmDeleteDialog'

export const studioActionClass = 'inline-flex min-h-10 w-full items-center justify-center gap-2 bg-[#ff3b30] px-3 py-2 font-nav text-[11px] font-bold uppercase tracking-[0.06em] text-white hover:bg-[#df3028] disabled:opacity-50'

export function DeletePostButton({ postId, title, onDeleted, inline = false, action = deletePost }: {
  postId: string
  title: string
  onDeleted: (id: string) => void
  inline?: boolean
  action?: typeof deletePost
}) {
  const [confirming, setConfirming] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  function close() {
    setConfirming(false)
    setError('')
  }

  async function handleDelete() {
    setPending(true)
    setError('')
    try {
      const result = await action(postId)
      if (result.success) {
        close()
        onDeleted(postId)
      }
      else setError(result.error ?? 'Не удалось удалить пост')
    } catch {
      setError('Не удалось удалить пост')
    } finally {
      setPending(false)
    }
  }

  return (
    <div onClick={event => event.stopPropagation()}>
      {inline && confirming ? (
        <div className="flex items-center justify-end gap-1">
          <button type="button" disabled={pending} aria-label="Подтвердить удаление" onClick={handleDelete}
            className="min-h-8 bg-[#ff3b30] px-2 text-xs text-white">Да</button>
          <button type="button" disabled={pending} aria-label="Отменить удаление" onClick={close}
            className="min-h-8 bg-white/10 px-2 text-xs text-white">Нет</button>
        </div>
      ) : (
        <button type="button" aria-label="Удалить" title={inline ? 'Удалить пост' : undefined}
          className={inline ? 'ml-auto flex min-h-8 min-w-8 items-center justify-center text-white/55 hover:text-red-400' : studioActionClass}
          onClick={() => setConfirming(true)}>
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M3 6h18M9 6V4h6v2M5 6l1 14h12l1-14M10 11v6m4-6v6" />
          </svg>
          {!inline && 'Удалить'}
        </button>
      )}
      {inline && error && <p role="alert" className="text-xs text-red-400">{error}</p>}
      {!inline && confirming && (
        <ConfirmDeleteDialog title="Удалить пост?"
          description={`Пост «${title || 'Без названия'}» будет удалён. Это действие нельзя отменить.`}
          pending={pending} error={error} onCancel={close} onConfirm={handleDelete} />
      )}
    </div>
  )
}
