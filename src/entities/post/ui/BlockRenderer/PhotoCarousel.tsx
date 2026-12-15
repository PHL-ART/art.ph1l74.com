'use client'

import { useEffect, useRef } from 'react'
import { mediaImageProps, type GalleryPhoto } from '@/shared/lib/mediaImageProps'
import styles from './photoCollection.module.css'

export function PhotoCarousel({ photos, title, onOpen }: {
  photos: GalleryPhoto[]
  title?: string
  onOpen: (index: number) => void
}) {
  const railRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const rail = railRef.current
    const figure = rail?.parentElement
    if (!rail || !figure) return
    const viewport = rail
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    let target: number | null = null
    let frame = 0
    let hide: ReturnType<typeof setTimeout>

    function stop() {
      cancelAnimationFrame(frame)
      frame = 0
      target = null
    }

    function animate() {
      if (target === null) return
      const distance = target - viewport.scrollLeft
      if (Math.abs(distance) < 2) {
        viewport.scrollLeft = target
        stop()
      } else {
        viewport.scrollLeft += Math.sign(distance) * Math.max(1, Math.abs(distance) * .25)
        frame = requestAnimationFrame(animate)
      }
    }

    function scroll(event: WheelEvent) {
      if (!event.cancelable || event.ctrlKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) {
        stop()
        return
      }
      const left = viewport.scrollLeft
      const end = viewport.scrollWidth - viewport.clientWidth
      if (end < 2 || (event.deltaY < 0 && left <= 1) || (event.deltaY > 0 && left >= end - 1)) return
      event.preventDefault()
      const unit = [1, 16, viewport.clientWidth][event.deltaMode] ?? 1
      target = Math.max(0, Math.min(end, (target ?? left) + event.deltaY * unit))
      if (reducedMotion?.matches) {
        viewport.scrollLeft = target
        stop()
      } else if (!frame) {
        frame = requestAnimationFrame(animate)
      }
    }

    function showThumb() {
      viewport.dataset.scrolling = ''
      clearTimeout(hide)
      hide = setTimeout(() => { delete viewport.dataset.scrolling }, 500)
    }

    figure.addEventListener('wheel', scroll, { passive: false })
    viewport.addEventListener('scroll', showThumb, { passive: true })
    viewport.addEventListener('pointerdown', stop)
    viewport.addEventListener('keydown', stop)
    return () => {
      stop()
      clearTimeout(hide)
      figure.removeEventListener('wheel', scroll)
      viewport.removeEventListener('scroll', showThumb)
      viewport.removeEventListener('pointerdown', stop)
      viewport.removeEventListener('keydown', stop)
    }
  }, [])

  return (
    <figure className={styles.collection}>
      <div ref={railRef} tabIndex={0} role="group" aria-label="Лента фотографий"
        className={`${styles.rail} scrollbar-without-buttons`}>
        {photos.map((photo, index) => (
          <button key={index} type="button" className={styles.tile} aria-haspopup="dialog"
            aria-label={photo.caption || `Открыть фотографию ${index + 1}`} onClick={() => onOpen(index)}>
            {/* eslint-disable-next-line @next/next/no-img-element -- Preserve each frame's intrinsic ratio. */}
            <img {...mediaImageProps(photo, [384, 640, 750], '(max-width: 760px) 65vw, 440px')}
              alt="" loading={index < 3 ? 'eager' : 'lazy'} decoding="async" draggable={false} />
          </button>
        ))}
      </div>
      {title && <figcaption className={styles.title}>{title}</figcaption>}
    </figure>
  )
}
