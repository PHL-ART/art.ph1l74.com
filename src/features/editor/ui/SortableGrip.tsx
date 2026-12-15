'use client'

import { useEffect, useRef, useState } from 'react'

export function useSortableRows<T extends HTMLElement>(onMove: (from: number, to: number) => void, scrollOnDrag = false) {
  const list = useRef<T>(null)
  const drag = useRef<{ from: number; to: number; start: number; y: number; moving: boolean } | null>(null)
  const scrollFrame = useRef(0)
  const [dropIndex, setDropIndex] = useState<number | null>(null)

  useEffect(() => () => cancelAnimationFrame(scrollFrame.current), [])

  function move(from: number, to: number) {
    if (from === to || to < 0 || !list.current || to >= list.current.childElementCount) return
    onMove(from, to)
    requestAnimationFrame(() => list.current?.children[to]?.querySelector<HTMLElement>('[data-sort-grip]')?.focus())
  }

  function cancel() {
    cancelAnimationFrame(scrollFrame.current)
    drag.current = null
    setDropIndex(null)
  }

  function updateDestination(active: NonNullable<typeof drag.current>, viewport: T) {
    const rows = Array.from(viewport.children)
    const hovered = rows.findIndex(row => {
      const { top, height } = row.getBoundingClientRect()
      return active.y < top + height / 2
    })
    const before = hovered === -1 ? rows.length : hovered
    active.to = before > active.from ? before - 1 : before
    setDropIndex(active.to)
  }

  function scrollAtEdge() {
    const active = drag.current
    const viewport = list.current
    if (!active || !viewport) return
    if (active.moving) {
      const { top, bottom } = viewport.getBoundingClientRect()
      const delta = active.y < top + 24 ? -6 : active.y > bottom - 24 ? 6 : 0
      const before = viewport.scrollTop
      viewport.scrollTop += delta
      if (before !== viewport.scrollTop) updateDestination(active, viewport)
    }
    scrollFrame.current = requestAnimationFrame(scrollAtEdge)
  }

  function grip(index: number) {
    return {
      onPointerDown(event: React.PointerEvent<HTMLButtonElement>) {
        if (!event.isPrimary || event.button !== 0) return
        drag.current = { from: index, to: index, start: event.clientY, y: event.clientY, moving: false }
        event.currentTarget.setPointerCapture(event.pointerId)
        if (scrollOnDrag) scrollFrame.current = requestAnimationFrame(scrollAtEdge)
      },
      onPointerMove(event: React.PointerEvent<HTMLButtonElement>) {
        const active = drag.current
        if (!active || !list.current || (!active.moving && Math.abs(event.clientY - active.start) < 5)) return
        active.moving = true
        active.y = event.clientY
        updateDestination(active, list.current)
      },
      onPointerUp() {
        if (drag.current) move(drag.current.from, drag.current.to)
        cancel()
      },
      onLostPointerCapture: cancel,
      onPointerCancel: cancel,
      onKeyDown(event: React.KeyboardEvent<HTMLButtonElement>) {
        if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
        event.preventDefault()
        move(index, index + (event.key === 'ArrowUp' ? -1 : 1))
      },
    }
  }

  return { list, dropIndex, grip }
}

export function SortableGrip({ label, events }: { label: string; events: React.ButtonHTMLAttributes<HTMLButtonElement> }) {
  return <button type="button" className="min-h-9 w-9 touch-none cursor-grab text-white/65 hover:text-white"
    aria-label={label} title="Перетащи или используй стрелки вверх и вниз" data-sort-grip {...events}>
    <span aria-hidden="true">⠿</span>
  </button>
}
