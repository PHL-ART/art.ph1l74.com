'use client'

import { useEffect, useId, useRef } from 'react'

export function ConfirmDeleteDialog({ title, description, pending, error, onCancel, onConfirm }: {
  title: string
  description: string
  pending: boolean
  error?: string
  onCancel: () => void
  onConfirm: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descriptionId = useId()
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (typeof dialog.showModal === 'function') dialog.showModal()
    else dialog.setAttribute('open', '')
    return () => {
      if (dialog.open && typeof dialog.close === 'function') dialog.close()
      else dialog.removeAttribute('open')
    }
  }, [])

  return (
    <dialog ref={ref} aria-labelledby={titleId} aria-describedby={descriptionId}
      onCancel={event => { event.preventDefault(); if (!pending) onCancel() }}
      className="m-auto w-[calc(100%-2rem)] max-w-sm border border-white/15 bg-[#151012] p-6 text-white backdrop:bg-black/70">
      <h2 id={titleId} className="font-display text-xl font-bold">{title}</h2>
      <p id={descriptionId} className="mt-2 text-sm text-white/75">{description}</p>
      {error && <p role="alert" className="mt-3 text-sm text-red-400">{error}</p>}
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" autoFocus disabled={pending} onClick={onCancel} className="min-h-11 border border-white/20 px-4 text-sm">Отмена</button>
        <button type="button" disabled={pending} onClick={onConfirm} className="min-h-11 bg-[#ff3b30] px-4 text-sm font-bold disabled:opacity-50">
          {pending ? 'Удаление…' : 'Удалить'}
        </button>
      </div>
    </dialog>
  )
}
