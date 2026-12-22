import { readBrowserStorage, writeBrowserStorage } from '@/shared/lib/browserStorage'

export type Episode = { src: string; title: string }
type AudioProgress = Episode & { time: number; duration: number; rate: number }

const storageKey = 'phl-audio-progress'
export const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2]

export function readAudioProgress(): AudioProgress | null {
  try {
    const saved = JSON.parse(readBrowserStorage(storageKey) ?? 'null') as AudioProgress | null
    if (!saved || typeof saved.src !== 'string' || typeof saved.title !== 'string' || !saved.title.trim() ||
      !Number.isFinite(saved.time) || saved.time < 0 ||
      !Number.isFinite(saved.duration) || saved.duration < 0 || !PLAYBACK_RATES.includes(saved.rate)) return null
    const url = new URL(saved.src)
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null
    return saved
  } catch {
    return null
  }
}

export function writeAudioProgress(progress: AudioProgress | null) {
  writeBrowserStorage(storageKey, progress ? JSON.stringify(progress) : null)
}
