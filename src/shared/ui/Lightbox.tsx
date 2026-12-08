'use client'

import { useEffect, useRef, type KeyboardEvent, type TouchEvent } from 'react'
import { mediaImageProps, type GalleryPhoto } from '@/shared/lib/mediaImageProps'

interface Props {
  photos: GalleryPhoto[]
  index: number
  onChange: (index: number) => void
  onClose: () => void
}

const buttonClass = 'grid h-11 w-11 place-items-center rounded-full border border-white/25 text-xl text-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white aria-disabled:opacity-40'
const swipeThreshold = 56
const swipeDominance = 1.2

export function Lightbox({ photos, index, onChange, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const touchStart = useRef<{ id: number; x: number; y: number } | null>(null)
  const photo = photos[index]
  const last = photos.length - 1

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const opener = document.activeElement
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    if (typeof dialog.showModal === 'function') dialog.showModal()
    else dialog.setAttribute('open', '')

    return () => {
      if (dialog.open && typeof dialog.close === 'function') dialog.close()
      document.body.style.overflow = previousOverflow
      if (opener instanceof HTMLElement) opener.focus()
    }
  }, [])

  function move(direction: number) {
    const next = index + direction
    if (next >= 0 && next <= last) onChange(next)
  }

  function handleKey(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      move(event.key === 'ArrowLeft' ? -1 : 1)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
    }
  }

  function handleTouchStart(event: TouchEvent<HTMLDialogElement>) {
    const touch = event.touches[0]
    const target = event.target
    touchStart.current = null
    if (event.touches.length !== 1 || (target instanceof Element && target.closest('button'))) return
    touchStart.current = { id: touch.identifier, x: touch.clientX, y: touch.clientY }
  }

  function handleTouchEnd(event: TouchEvent<HTMLDialogElement>) {
    const start = touchStart.current
    touchStart.current = null
    if (!start) return
    const end = Array.from(event.changedTouches).find(touch => touch.identifier === start.id)
    if (!end) return

    const dx = end.clientX - start.x
    const dy = end.clientY - start.y
    const horizontal = Math.abs(dx)
    const vertical = Math.abs(dy)
    if (horizontal >= swipeThreshold && horizontal > vertical * swipeDominance) {
      move(dx < 0 ? 1 : -1)
    } else if (dy <= -swipeThreshold && vertical > horizontal * swipeDominance) {
      onClose()
    }
  }

  return (
    <dialog
      ref={ref}
      aria-label="Фотографии публикации"
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none touch-none grid-cols-[minmax(44px,1fr)_minmax(0,1200px)_minmax(44px,1fr)] grid-rows-[minmax(44px,1fr)_minmax(0,var(--photo-height))_minmax(44px,1fr)] gap-x-2 gap-y-2 overflow-hidden bg-transparent px-[max(8px,env(safe-area-inset-left),env(safe-area-inset-right))] py-[max(4px,env(safe-area-inset-top),env(safe-area-inset-bottom))] text-white [--photo-height:clamp(0px,calc((100vw-120px)*1.5),760px)] backdrop:bg-black/85 open:grid md:gap-x-3 md:gap-y-[clamp(8px,4dvh,42px)] md:[--photo-height:760px]"
      onKeyDown={handleKey}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={() => { touchStart.current = null }}
      onCancel={event => { event.preventDefault(); onClose() }}
      onClick={event => { if (event.target === event.currentTarget) onClose() }}
    >
      <p className="pointer-events-none col-start-2 row-start-1 self-end justify-self-center font-nav text-sm tabular-nums text-white/80" aria-live="polite">
        {index + 1} / {photos.length}
      </p>
      {last > 0 && (
        <button type="button" className={`${buttonClass} col-start-1 row-start-2 self-center justify-self-end`}
          aria-label="Предыдущая фотография" aria-disabled={index === 0} onClick={() => move(-1)}>‹</button>
      )}
      <figure className="pointer-events-none col-start-2 row-start-2 flex min-h-0 min-w-0 flex-col items-center justify-center gap-2">
        {/* eslint-disable-next-line @next/next/no-img-element -- These bounded variants are served by the Next.js optimizer. */}
        <img key={photo.src} {...mediaImageProps(photo, [640, 1080, 1200, 1920], '(max-width: 767px) calc(100vw - 120px), (max-width: 1328px) calc(100vw - 128px), 1200px')}
          alt={photo.caption ?? `Фотография ${index + 1}`} decoding="async" draggable={false}
          className="pointer-events-auto h-auto min-h-0 w-auto max-h-full max-w-full select-none object-contain" />
        {photo.caption && (
          <figcaption className="pointer-events-auto line-clamp-2 shrink-0 text-center text-sm text-white/75">{photo.caption}</figcaption>
        )}
      </figure>
      {last > 0 && (
        <button type="button" className={`${buttonClass} col-start-3 row-start-2 self-center justify-self-start`}
          aria-label="Следующая фотография" aria-disabled={index === last} onClick={() => move(1)}>›</button>
      )}
      <button type="button" className={`${buttonClass} col-start-2 row-start-3 self-start justify-self-center`}
        aria-label="Закрыть" onClick={onClose}>×</button>
    </dialog>
  )
}
