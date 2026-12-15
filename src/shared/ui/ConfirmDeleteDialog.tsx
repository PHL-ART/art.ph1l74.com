'use client'

import { StudioDialog, studioPrimary, studioSecondary } from './StudioDialog'

export function ConfirmDeleteDialog({ title, description, pending, error, onCancel, onConfirm }: {
  title: string
  description: string
  pending: boolean
  error?: string
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <StudioDialog title={title} busy={pending} onClose={onCancel} size="sm" withCloseButton={false}>
      <p className="text-sm text-white/75">{description}</p>
      {error && <p role="alert" className="mt-3 text-sm text-red-400">{error}</p>}
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" data-autofocus disabled={pending} onClick={onCancel} className={studioSecondary}>Отмена</button>
        <button type="button" disabled={pending} onClick={onConfirm} className={studioPrimary}>
          {pending ? 'Удаление…' : 'Удалить'}
        </button>
      </div>
    </StudioDialog>
  )
}
