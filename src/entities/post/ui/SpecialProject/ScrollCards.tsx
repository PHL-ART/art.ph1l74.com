'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import styles from './specialProject.module.css'

export function ScrollCards({ children, focusable }: { children: ReactNode; focusable: boolean }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const rail = ref.current
    if (!rail) return

    const scroll = (event: WheelEvent) => {
      if (event.defaultPrevented || !event.cancelable || event.ctrlKey || event.shiftKey) return
      const mode = event.deltaMode
      const { deltaX, deltaY } = event
      if (Math.abs(deltaX) >= Math.abs(deltaY)) return

      const left = rail.scrollLeft
      const end = rail.scrollWidth - rail.clientWidth
      if (end < 1 || (deltaY < 0 && left <= 0) || (deltaY > 0 && left >= end - 1)) return

      const unit = [1, 16, rail.clientWidth][mode] ?? 1
      event.preventDefault()
      rail.scrollLeft = Math.max(0, Math.min(end, left + deltaY * unit))
    }

    rail.addEventListener('wheel', scroll, { passive: false })
    return () => rail.removeEventListener('wheel', scroll)
  }, [])

  return <div ref={ref} className={`${styles.scrollCards} scrollbar-without-buttons`}
    tabIndex={focusable ? 0 : undefined} role="group" aria-label="Список карточек">
    {children}
  </div>
}
