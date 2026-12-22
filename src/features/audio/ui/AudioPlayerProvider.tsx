'use client'

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { AudioControls, type Playback } from './AudioControls'
import { PLAYBACK_RATES, readAudioProgress, writeAudioProgress, type Episode } from '../model/audioProgress'
import { useStoragePreferences } from '@/shared/ui/StoragePreferences'
import styles from './audioPlayer.module.css'

const initialPlayback: Playback = { time: 0, duration: 0, playing: false, waiting: false, error: false, ended: false }
const PlayerContext = createContext<{
  active: Episode | null
  playback: Playback
  toggle: (episode: Episode) => void
  seek: (time: number) => void
  rate: number
  setRate: (rate: number) => void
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
  const { consent } = useStoragePreferences()
  const canSave = dock && consent?.preferences === true
  const episodeRef = useRef<Episode | null>(null)
  const pendingResume = useRef<{ time: number; duration: number } | null>(null)
  const completed = useRef(false)
  const lastSave = useRef(0)
  const rateRef = useRef(1)
  const [active, setActive] = useState<Episode | null>(null)
  const [restored, setRestored] = useState(false)
  const [rate, setRateState] = useState(1)
  const [playback, setPlayback] = useState(initialPlayback)
  const [visibleCards, setVisibleCards] = useState(() => new Map<HTMLElement, Episode>())

  const save = useCallback((force = true) => {
    const element = audio.current
    const episode = episodeRef.current
    if (!canSave || !element || !episode || completed.current || element.ended) return
    const now = Date.now()
    if (!force && now - lastSave.current < 5000) return
    lastSave.current = now
    const duration = Number.isFinite(element.duration) ? element.duration : 0
    writeAudioProgress({
      ...episode,
      time: pendingResume.current?.time ?? element.currentTime,
      duration: pendingResume.current?.duration ?? duration,
      rate: rateRef.current,
    })
  }, [canSave])

  useEffect(() => {
    if (!dock || consent === undefined) return
    if (!canSave) {
      writeAudioProgress(null)
      // Discard a previously restored episode if its storage permission was revoked.
      if (pendingResume.current && !audio.current?.hasAttribute('src')) {
        episodeRef.current = null
        pendingResume.current = null
        setActive(null)
        setRestored(false)
        setPlayback(initialPlayback)
      }
      return
    }

    if (episodeRef.current) {
      save()
      return
    }
    const saved = readAudioProgress()
    if (!saved) return
    const { src, title, time, duration, rate: savedRate } = saved
    episodeRef.current = { src, title }
    pendingResume.current = { time, duration }
    rateRef.current = savedRate
    setActive(episodeRef.current)
    setPlayback({ ...initialPlayback, time, duration })
    setRateState(savedRate)
    setRestored(true)
  }, [dock, canSave, consent, save])

  useEffect(() => {
    if (!canSave) return
    const flush = () => save()
    const visibility = () => { if (document.visibilityState === 'hidden') flush() }
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [canSave, save])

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
    if (!episodeRef.current) return
    const playing = !element.paused && !element.ended && !element.error
    setPlayback(current => ({
      time: pendingResume.current?.time ?? element.currentTime,
      duration: Number.isFinite(element.duration) ? element.duration : pendingResume.current?.duration ?? 0,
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
    const sameEpisode = isSameEpisode(episodeRef.current, episode)
    if (sameEpisode && !element.paused && !element.ended && !playback.error) {
      element.pause()
      sync(element)
      save()
      return
    }

    if (!sameEpisode) {
      episodeRef.current = episode
      pendingResume.current = { time: 0, duration: 0 }
      element.src = episode.src
      setActive(episode)
      setPlayback(initialPlayback)
    } else if (!element.hasAttribute('src')) {
      element.src = episode.src
    } else if (element.error) {
      element.load()
    }

    completed.current = false
    setRestored(false)
    element.defaultPlaybackRate = rateRef.current
    element.playbackRate = rateRef.current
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
    save()
  }

  function seek(time: number) {
    const element = audio.current
    if (!element || !Number.isFinite(time)) return
    const pending = pendingResume.current
    if (pending) {
      pending.time = Math.min(pending.duration, Math.max(0, time))
      setPlayback(current => ({ ...current, time: pending.time }))
      save()
      return
    }
    if (!Number.isFinite(element.duration)) return
    element.currentTime = Math.min(element.duration, Math.max(0, time))
    sync(element)
    save()
  }

  function setRate(next: number) {
    if (!PLAYBACK_RATES.includes(next)) return
    rateRef.current = next
    setRateState(next)
    if (audio.current) {
      audio.current.defaultPlaybackRate = next
      audio.current.playbackRate = next
    }
    save()
  }

  function stop() {
    ++command.current
    episodeRef.current = null
    pendingResume.current = null
    setActive(null)
    setRestored(false)
    setPlayback(initialPlayback)
    const element = audio.current
    if (element?.hasAttribute('src')) {
      element.pause()
      element.removeAttribute('src')
      element.load()
    }
    if (dock) writeAudioProgress(null)
  }

  const showDock = dock && active && !playback.ended &&
    (restored || !Array.from(visibleCards.values()).some(episode => isSameEpisode(active, episode)))

  return (
    <PlayerContext.Provider value={{ active, playback, toggle, seek, rate, setRate, setVisible, dock }}>
      <audio ref={audio} preload="none" hidden
        onLoadedMetadata={event => {
          const element = event.currentTarget
          const pending = pendingResume.current
          if (pending) {
            pendingResume.current = null
            // If the file changed and is now shorter, restart it from the beginning.
            if (pending.time > 0 && pending.time < element.duration) element.currentTime = pending.time
          }
          sync(element)
        }}
        onDurationChange={event => sync(event.currentTarget)}
        onTimeUpdate={event => { sync(event.currentTarget); save(false) }}
        onPlaying={event => sync(event.currentTarget)}
        onWaiting={event => sync(event.currentTarget)}
        onCanPlay={event => sync(event.currentTarget)}
        onPause={event => { sync(event.currentTarget); save() }}
        onEnded={event => {
          if (!episodeRef.current || !event.currentTarget.ended) return
          completed.current = true
          if (dock) writeAudioProgress(null)
          sync(event.currentTarget)
        }}
        onError={event => sync(event.currentTarget)} />
      {children}
      {showDock && <AudioDock episode={active} playback={playback} toggle={() => toggle(active)} seek={seek}
        rate={rate} setRate={setRate} stop={stop} />}
    </PlayerContext.Provider>
  )
}

function AudioDock({ episode, playback, toggle, seek, rate, setRate, stop }: {
  episode: Episode
  playback: Playback
  toggle: () => void
  seek: (time: number) => void
  rate: number
  setRate: (rate: number) => void
  stop: () => void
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
        <div className={styles.dockHeading}>
          <p className={styles.dockTitle} title={episode.title}>{episode.title}</p>
          <button type="button" className={styles.stop} onClick={stop} aria-label="Остановить выпуск и сбросить прогресс">×</button>
        </div>
        <AudioControls title={episode.title} playback={playback} toggle={toggle} seek={seek} rate={rate} setRate={setRate} />
      </div>
    </section>
  </>
}
