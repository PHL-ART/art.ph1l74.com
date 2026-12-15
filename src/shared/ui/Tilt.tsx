'use client'

import { useRef, type PointerEvent, type ReactNode } from 'react'
import styles from './tilt.module.css'

export function Tilt({ children, maxRotate = 4 }: { children: ReactNode; maxRotate?: number }) {
  const surface = useRef<HTMLDivElement>(null)

  function move(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== 'mouse' || !surface.current) return
    // Координаты берём с неподвижной обёртки, иначе наклон на краях будет дрожать.
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect()
    if (!width || !height) return
    const x = Math.max(-1, Math.min(1, 2 * (event.clientX - left) / width - 1))
    const y = Math.max(-1, Math.min(1, 2 * (event.clientY - top) / height - 1))
    surface.current.style.setProperty('--tilt-x', `${-y * maxRotate}deg`)
    surface.current.style.setProperty('--tilt-y', `${x * maxRotate}deg`)
  }

  function reset() {
    surface.current?.style.removeProperty('--tilt-x')
    surface.current?.style.removeProperty('--tilt-y')
  }

  return <div className={styles.target} onPointerMove={move} onPointerLeave={reset} onPointerCancel={reset}>
    <div ref={surface} className={styles.surface}>{children}</div>
  </div>
}
