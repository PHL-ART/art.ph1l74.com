'use client'

import { useEffect, useRef } from 'react'
import { HERO_GRADIENT } from '@/shared/lib/gradients'
import { AudioControls } from './AudioControls'
import { isSameEpisode, useAudioPlayer } from './AudioPlayerProvider'
import styles from './audioPlayer.module.css'

export function AudioEpisodeCard({ src, title, series, cover }: {
  src: string
  title: string
  series?: string
  cover?: string | null
}) {
  const card = useRef<HTMLElement>(null)
  const { active, playback, toggle, seek, rate, setRate, setVisible, dock } = useAudioPlayer()
  const episode = { src, title }
  const isActive = isSameEpisode(active, episode)

  useEffect(() => {
    const node = card.current
    if (!node || !dock) return
    const observer = new IntersectionObserver(([entry]) => {
      setVisible(node, entry.isIntersecting ? { src, title } : null)
    })
    observer.observe(node)
    return () => {
      observer.disconnect()
      setVisible(node, null)
    }
  }, [dock, src, title, setVisible])

  return (
    <section ref={card} className={styles.card} aria-label={title}>
      <div className={styles.cover} aria-hidden="true"
        style={{ backgroundImage: cover ? `url(${JSON.stringify(cover)}), ${HERO_GRADIENT}` : HERO_GRADIENT }} />
      <div className={styles.titles}>
        {series && <p className={styles.series}>{series}</p>}
        <p className={styles.title}>{title}</p>
      </div>
      <AudioControls title={title} playback={isActive ? playback : undefined} toggle={() => toggle(episode)} seek={seek}
        rate={rate} setRate={setRate} />
    </section>
  )
}
