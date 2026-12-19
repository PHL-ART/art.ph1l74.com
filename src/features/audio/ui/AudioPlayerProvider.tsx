'use client'

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { AudioControls, type Playback } from './AudioControls'
import styles from './audioPlayer.module.css'

type Episode = { src: string; title: string }

const initialPlayback: Playback = { time: 0, duration: 0, playing: false, waiting: false, error: false, ended: false }
const PlayerContext = createContext<{
  active: Episode | null
  playback: Playback
  toggle: (episode: Episode) => void
  seek: (time: number) => void
  setVisible: (card: HTMLElement, episode: Episode | null) => void
  dock: boolean
} | null>(null)

export function useAudioPlayer() {
  const player = useContext(PlayerContext)
  if (!player) throw new Error('Audio blocks require AudioPlayerProvider')
  return player
}

export function isSameEpisode(first: Episode | null, second: Episode) {
  return first?.src === second.src && first.title === second.title
}

export function AudioPlayerProvider({ children, dock = false }: { children: ReactNode; dock?: boolean }) {
  const audio = useRef<HTMLAudioElement>(null)
  const command = useRef(0)
  const [active, setActive] = useState<Episode | null>(null)
  const [playback, setPlayback] = useState(initialPlayback)
  const [visibleCards, setVisibleCards] = useState(() => new Map<HTMLElement, Episode>())

  useEffect(() => {
    const element = audio.current
    return () => {
      // A detached audio element can continue playing after the preview closes.
      if (element && !element.paused) element.pause()
    }
  }, [])

  const setVisible = useCallback((card: HTMLElement, episode: Episode | null) => {
    setVisibleCards(current => {
      if (episode ? isSameEpisode(current.get(card) ?? null, episode) : !current.has(card)) return current
      const next = new Map(current)
      if (episode) next.set(card, episode)
      else next.delete(card)
      return next
    })
  }, [])

  function sync(element: HTMLAudioElement) {
    const playing = !element.paused && !element.ended && !element.error
    setPlayback(current => ({
      time: element.currentTime,
      duration: Number.isFinite(element.duration) ? element.duration : 0,
      playing,
      waiting: playing && element.readyState < 3,
      error: Boolean(element.error) || current.error,
      ended: element.ended || current.ended,
    }))
  }

  function toggle(episode: Episode) {
    const element = audio.current
    if (!element) return
    const attempt = ++command.current
    const sameEpisode = isSameEpisode(active, episode)
    if (sameEpisode && !element.paused && !element.ended && !playback.error) {
      element.pause()
      sync(element)
      return
    }

    if (!sameEpisode) {
      element.src = episode.src
      setActive(episode)
      setPlayback(initialPlayback)
    } else if (element.error) {
      element.load()
    }

    // Keep play() in the click handler so it retains the browser's user activation.
    const started = element.play()
    setPlayback(current => ({
      ...current,
      playing: true,
      waiting: element.readyState < 3,
      error: false,
      ended: false,
    }))
    started.catch(() => {
      if (attempt !== command.current) return
      setPlayback(current => ({ ...current, playing: false, waiting: false, error: true }))
    })
  }

  function seek(time: number) {
    const element = audio.current
    if (!element || !Number.isFinite(element.duration) || !Number.isFinite(time)) return
    element.currentTime = Math.min(element.duration, Math.max(0, time))
    sync(element)
  }

  const showDock = dock && active && !playback.ended &&
    !Array.from(visibleCards.values()).some(episode => isSameEpisode(active, episode))

  return (
    <PlayerContext.Provider value={{ active, playback, toggle, seek, setVisible, dock }}>
      <audio ref={audio} preload="none" hidden
        onLoadedMetadata={event => sync(event.currentTarget)}
        onDurationChange={event => sync(event.currentTarget)}
        onTimeUpdate={event => sync(event.currentTarget)}
        onPlaying={event => sync(event.currentTarget)}
        onWaiting={event => sync(event.currentTarget)}
        onCanPlay={event => sync(event.currentTarget)}
        onPause={event => sync(event.currentTarget)}
        onEnded={event => sync(event.currentTarget)}
        onError={event => sync(event.currentTarget)} />
      {children}
      {showDock && <AudioDock episode={active} playback={playback} toggle={() => toggle(active)} seek={seek} />}
    </PlayerContext.Provider>
  )
}

function AudioDock({ episode, playback, toggle, seek }: {
  episode: Episode
  playback: Playback
  toggle: () => void
  seek: (time: number) => void
}) {
  const panel = useRef<HTMLElement>(null)
  const spacer = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const node = panel.current
    const reserve = spacer.current
    if (!node || !reserve) return
    const measure = () => { reserve.style.height = `${node.offsetHeight}px` }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  return <>
    <div ref={spacer} aria-hidden="true" />
    <section ref={panel} className={styles.dock} aria-label="Нижний аудиоплеер">
      <div className={styles.dockContent}>
        <p className={styles.dockTitle} title={episode.title}>{episode.title}</p>
        <AudioControls title={episode.title} playback={playback} toggle={toggle} seek={seek} />
      </div>
    </section>
  </>
}
