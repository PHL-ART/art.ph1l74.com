'use client'

import { useEffect, useId, useRef, type ReactNode } from 'react'

export const studioField = 'min-h-11 w-full min-w-0 border border-white/20 bg-[#0a0708] px-3 text-sm text-white focus:border-[#ff3b30] focus:outline-none'
export const studioPrimary = 'inline-flex min-h-11 items-center justify-center bg-[#ff3b30] px-4 font-nav text-[11px] font-bold uppercase tracking-wider text-white hover:bg-[#df3028] disabled:opacity-50'
export const studioSecondary = 'inline-flex min-h-11 items-center justify-center border border-white/20 px-4 font-nav text-[11px] font-bold uppercase tracking-wider text-white hover:bg-white/10 disabled:opacity-50'

export function StudioDialog({ title, busy, onClose, children }: {
  title: string; busy?: boolean; onClose: () => void; children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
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
    <dialog ref={ref} aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); if (!busy) onClose() }}
      className="m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto border border-white/15 bg-[#151012] p-5 text-white backdrop:bg-black/70 sm:p-6">
      <h2 id={titleId} className="mb-5 font-display text-xl font-bold">{title}</h2>
      {children}
    </dialog>
  )
}
