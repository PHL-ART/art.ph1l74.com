import type { CSSProperties } from 'react'
import { PLAYBACK_RATES } from '../model/audioProgress'
import styles from './audioPlayer.module.css'

export type Playback = {
  time: number
  duration: number
  playing: boolean
  waiting: boolean
  error: boolean
  ended: boolean
}

function formatTime(seconds: number) {
  const total = Math.floor(seconds)
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor(total / 60) % 60
  const remainder = String(total % 60).padStart(2, '0')
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${remainder}` : `${minutes}:${remainder}`
}

export function AudioControls({ title, playback, toggle, seek, rate, setRate }: {
  title: string
  playback?: Playback
  toggle: () => void
  seek: (time: number) => void
  rate: number
  setRate: (rate: number) => void
}) {
  const { time = 0, duration = 0, playing, waiting, error } = playback ?? {}
  const position = duration ? Math.min(time, duration) : time
  const elapsed = formatTime(position)
  const total = duration ? formatTime(duration) : '–:––'
  const action = playing ? 'Пауза' : error ? 'Повторить загрузку' : 'Воспроизвести'

  return (
    <div className={styles.controls}>
      <button type="button" className={styles.play} onClick={toggle} aria-label={`${action} — ${title}`}>
        <span aria-hidden="true" className={playing ? styles.pauseIcon : styles.playIcon} />
      </button>
      <input type="range" className={styles.seek} min={0} max={duration || 1} step="any"
        value={duration ? position : 0} disabled={!duration || error} onChange={event => seek(event.currentTarget.valueAsNumber)}
        aria-label={`Перемотка — ${title}`} aria-valuetext={`${elapsed} из ${total}`}
        style={{ '--progress': `${duration ? position / duration * 100 : 0}%` } as CSSProperties} />
      <span className={styles.time} aria-hidden="true">{elapsed} / {total}</span>
      <select className={styles.rate} value={rate} onChange={event => setRate(Number(event.currentTarget.value))}
        aria-label={`Скорость воспроизведения — ${title}`}>
        {PLAYBACK_RATES.map(option => <option key={option} value={option}>{String(option).replace('.', ',')}×</option>)}
      </select>
      {(error || waiting) && <p className={styles.status} role="status">
        {error ? 'Не удалось воспроизвести аудио. Попробуйте ещё раз.' : 'Загружается аудио…'}
      </p>}
    </div>
  )
}
