'use client'

import { useEffect, useRef, useState } from 'react'
import { mediaImageProps, type GalleryPhoto } from '@/shared/lib/mediaImageProps'
import styles from './photoCollection.module.css'

const duration = 4500
// Outline paths from Tabler Icons, MIT, copyright Paweł Kuna.
const icons = {
  previous: 'M15 6l-6 6l6 6',
  next: 'M9 6l6 6l-6 6',
  play: 'M7 4v16l13 -8l-13 -8',
  pause: 'M6 5m0 1a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1v12a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1z M14 5m0 1a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1v12a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1z',
}

function Control({ icon, label, onClick, disabled }: {
  icon: keyof typeof icons
  label: string
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <button type="button" className={styles.control} aria-label={label} title={label} onClick={onClick} disabled={disabled}>
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor"
        strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={icons[icon]} />
      </svg>
    </button>
  )
}

export function PhotoSlideshow({ photos, title, onOpen, suspended, autoplay }: {
  photos: GalleryPhoto[]
  title?: string
  onOpen: (index: number) => void
  suspended: boolean
  autoplay: boolean
}) {
  const [frame, setFrame] = useState({ current: 0, previous: null as number | null })
  const [playing, setPlaying] = useState(false)
  const [inView, setInView] = useState(false)
  const [visible, setVisible] = useState(true)
  const [reducedMotion, setReducedMotion] = useState(false)
  const screen = useRef<HTMLButtonElement>(null)
  const progress = useRef<HTMLDivElement>(null)
  const elapsed = useRef(0)
  const last = photos.length - 1
  const { current, previous } = frame

  useEffect(() => {
    const preference = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    setReducedMotion(Boolean(preference?.matches))
    setPlaying(autoplay && !preference?.matches)
    function changePreference(event: MediaQueryListEvent) {
      setReducedMotion(event.matches)
      if (event.matches) setPlaying(false)
    }
    preference?.addEventListener('change', changePreference)
    return () => preference?.removeEventListener('change', changePreference)
  }, [autoplay])

  useEffect(() => {
    function changeVisibility() { setVisible(!document.hidden) }
    changeVisibility()
    document.addEventListener('visibilitychange', changeVisibility)
    const observer = typeof IntersectionObserver === 'undefined' ? null :
      new IntersectionObserver(([entry]) => setInView(entry.intersectionRatio >= .25), { threshold: .25 })
    if (screen.current) observer?.observe(screen.current)
    if (!observer) setInView(true)
    return () => {
      observer?.disconnect()
      document.removeEventListener('visibilitychange', changeVisibility)
    }
  }, [])

  useEffect(() => {
    const segment = progress.current?.children[current]?.firstElementChild as HTMLElement | undefined
    function drawProgress() {
      const ratio = reducedMotion ? Number(elapsed.current >= duration) : elapsed.current / duration
      segment?.style.setProperty('--photo-progress', String(.2 + .8 * ratio))
    }
    drawProgress()
    if (!playing || !inView || !visible || suspended || last < 1) return

    let previousTime = performance.now()
    let request = requestAnimationFrame(tick)
    function tick(time: number) {
      elapsed.current = Math.min(duration, elapsed.current + Math.max(0, time - previousTime))
      previousTime = time
      drawProgress()
      if (elapsed.current < duration) {
        request = requestAnimationFrame(tick)
      } else if (current < last) {
        elapsed.current = 0
        setFrame({ current: current + 1, previous: current })
      } else {
        setPlaying(false)
      }
    }
    return () => cancelAnimationFrame(request)
  }, [current, inView, last, playing, reducedMotion, suspended, visible])

  function move(direction: number) {
    const target = current + direction
    if (!photos[target]) return
    elapsed.current = 0
    setPlaying(false)
    setFrame({ current: target, previous: current })
  }

  function toggle() {
    if (!playing && current === last && elapsed.current >= duration) {
      elapsed.current = 0
      setFrame({ current: 0, previous: current })
    }
    setPlaying(!playing)
  }

  return (
    <figure className={styles.collection}>
      <button ref={screen} type="button" className={`${styles.screen} ${styles.tile}`} aria-haspopup="dialog"
        aria-label={`Открыть фотографию ${current + 1} из ${photos.length}`} onClick={() => onOpen(current)}>
        {(previous === null ? [current] : [previous, current]).map(index => (
          // eslint-disable-next-line @next/next/no-img-element -- These bounded variants are served by the Next.js optimizer.
          <img key={index} {...mediaImageProps(photos[index], [640, 750, 1080], '(max-width: 760px) 92vw, 688px')}
            className={index === current && previous !== null ? styles.current : undefined}
            alt="" loading="lazy" decoding="async" draggable={false} />
        ))}
      </button>
      {last > 0 && <div ref={progress} className={styles.progress} aria-hidden="true">
        {photos.map((_, index) => (
          <div className={styles.segment} key={index}>
            {/* Changing the key on role changes clears the previous frame's animated fill. */}
            <span key={index === current ? 'current' : 'inactive'}
              style={{ '--photo-progress': index < current ? 1 : 0 } as React.CSSProperties} />
          </div>
        ))}
      </div>}
      {(title || last > 0) && <figcaption className={styles.bar}>
        {title && <span className={styles.title}>{title}</span>}
        {last > 0 && <div className={styles.controls}>
          <Control icon="previous" label="Предыдущий кадр слайдшоу" disabled={current === 0} onClick={() => move(-1)} />
          <Control icon={playing ? 'pause' : 'play'} label={playing ? 'Приостановить слайдшоу' : 'Запустить слайдшоу'} onClick={toggle} />
          <Control icon="next" label="Следующий кадр слайдшоу" disabled={current === last} onClick={() => move(1)} />
        </div>}
      </figcaption>}
    </figure>
  )
}
