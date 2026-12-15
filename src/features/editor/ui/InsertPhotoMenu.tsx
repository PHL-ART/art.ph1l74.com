'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { photoCollectionLabels, type PhotoCollectionLayout } from '@/entities/post/photoCollection'

export type PhotoInsert = 'image' | PhotoCollectionLayout
const options: [PhotoInsert, string][] = [
  ['image', 'Фотография'],
  ['carousel', photoCollectionLabels.carousel],
  ['grid', photoCollectionLabels.grid],
  ['slideshow', photoCollectionLabels.slideshow],
]

export function InsertPhotoMenu({ onSelect }: { onSelect: (type: PhotoInsert) => void }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const items = useRef<HTMLDivElement>(null)
  const id = useId()

  useEffect(() => {
    if (!open) return
    items.current?.querySelector('button')?.focus()
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [open])

  return (
    <div ref={root} className="relative" onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
    }} onKeyDown={event => {
      if (!open) return
      if (event.key === 'Escape') {
        event.preventDefault()
        setOpen(false)
        trigger.current?.focus()
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        const buttons = Array.from(items.current?.querySelectorAll('button') ?? [])
        const index = buttons.findIndex(button => button === document.activeElement)
        buttons[(index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length]?.focus()
      }
    }}>
      <button ref={trigger} type="button" aria-label="Картинки" title="Картинки"
        aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}
        className="flex h-8 w-8 items-center justify-center text-white/70 hover:bg-white/10 aria-expanded:text-[#ff3b30]">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.8" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <circle cx="8.5" cy="8.5" r="1.5" />
          <path d="M21 15l-5-5L5 21" />
        </svg>
      </button>
      <div id={id} ref={items} hidden={!open}
        className="absolute right-0 top-full z-20 mt-2 w-40 border border-white/15 bg-[#181415] p-1 shadow-lg">
        {options.map(([type, label]) => (
          <button key={type} type="button" className="block min-h-11 w-full px-3 text-left text-sm hover:bg-white/10 focus-visible:bg-white/10"
            onClick={() => {
              trigger.current?.focus()
              setOpen(false)
              onSelect(type)
            }}>
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}
