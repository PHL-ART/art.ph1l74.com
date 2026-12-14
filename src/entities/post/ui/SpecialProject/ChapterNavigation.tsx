'use client'

import { useEffect, useRef, useState } from 'react'
import styles from './specialProject.module.css'

export function ChapterNavigation({ chapters }: { chapters: { id: string; title: string }[] }) {
  const nav = useRef<HTMLElement>(null)
  const [active, setActive] = useState<string | undefined>(chapters[0]?.id)

  useEffect(() => {
    const navigation = nav.current
    const article = navigation?.closest('article')
    if (!navigation || !article) return
    const sections = Array.from(article.querySelectorAll<HTMLElement>('[data-special-chapter]'))
    const container = article.closest<HTMLElement>('[data-special-scroll]')
    const scroller = container ?? window
    let frame = 0
    function update() {
      if (!navigation) return
      const line = navigation.getBoundingClientRect().bottom + 25
      const current = sections.findLast(section => section.getBoundingClientRect().top <= line)
      const offset = container?.scrollTop ?? window.scrollY
      const height = container?.clientHeight ?? window.innerHeight
      const total = container?.scrollHeight ?? document.documentElement.scrollHeight
      setActive(offset > 0 && offset + height >= total - 2 ? sections.at(-1)?.id : (current ?? sections[0])?.id)
    }
    function recalculate() {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(update)
    }
    update()
    scroller.addEventListener('scroll', recalculate, { passive: true })
    window.addEventListener('resize', recalculate)
    return () => {
      cancelAnimationFrame(frame)
      scroller.removeEventListener('scroll', recalculate)
      window.removeEventListener('resize', recalculate)
    }
  }, [chapters])

  useEffect(() => {
    const navigation = nav.current
    const link = navigation?.querySelector<HTMLElement>('[aria-current]')
    if (!navigation || !link) return
    const viewport = navigation.getBoundingClientRect()
    const item = link.getBoundingClientRect()
    if (item.right > viewport.right) navigation.scrollLeft += item.right - viewport.right
    if (item.left < viewport.left) navigation.scrollLeft -= viewport.left - item.left
  }, [active])

  return (
    <nav ref={nav} className={styles.navigation} aria-label="Главы выпуска">
      {chapters.map(({ id, title }) => (
        <a key={id} href={`#${id}`} aria-current={id === active ? 'location' : undefined}
          onClick={event => {
            if (!nav.current?.closest('[data-special-scroll]')) return
            event.preventDefault()
            const heading = document.getElementById(id)?.querySelector('h2')
            heading?.focus({ preventScroll: true })
            document.getElementById(id)?.scrollIntoView()
          }}>{title}</a>
      ))}
    </nav>
  )
}
