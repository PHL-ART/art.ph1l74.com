import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AudioEpisodeCard } from './AudioEpisodeCard'
import { AudioPlayerProvider } from './AudioPlayerProvider'
import { StorageNotice, StoragePreferencesProvider, StorageSettingsButton } from '@/shared/ui/StoragePreferences'
import { CONSENT_KEY } from '@/shared/lib/browserStorage'
import { readAudioProgress } from '../model/audioProgress'

const first = { src: 'https://storage.example.test/media/first.mp3', title: 'Первый выпуск' }
const second = { src: 'https://storage.example.test/media/second.mp3', title: 'Второй выпуск' }
const intersections = new Map<Element, IntersectionObserverCallback>()

function showCard(title: string, isIntersecting: boolean) {
  const card = screen.getByRole('region', { name: title })
  const bounds = card.getBoundingClientRect()
  act(() => intersections.get(card)?.(
    [{
      target: card, isIntersecting, time: performance.now(), intersectionRatio: Number(isIntersecting),
      boundingClientRect: bounds, intersectionRect: bounds, rootBounds: null,
    }],
    {} as IntersectionObserver,
  ))
}

function Page({ article = true }: { article?: boolean }) {
  return <AudioPlayerProvider dock>
    {article ? <><AudioEpisodeCard {...first} /><AudioEpisodeCard {...second} /></> : <h1>Фото</h1>}
  </AudioPlayerProvider>
}

function mockMedia(audio: HTMLAudioElement) {
  const state = { paused: true, ended: false, readyState: 0, duration: NaN }
  for (const key of ['paused', 'ended', 'readyState', 'duration'] as const) {
    Object.defineProperty(audio, key, { get: () => state[key] })
  }
  vi.spyOn(audio, 'play').mockImplementation(async () => { state.paused = false })
  vi.spyOn(audio, 'pause').mockImplementation(() => { state.paused = true })
  vi.spyOn(audio, 'load').mockImplementation(() => {})
  return state
}

beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', class {
    private card?: Element
    constructor(private callback: IntersectionObserverCallback) {}
    observe(card: Element) {
      this.card = card
      intersections.set(card, this.callback)
    }
    disconnect() { if (this.card) intersections.delete(this.card) }
  })
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    disconnect() {}
  })
})

afterEach(() => {
  intersections.clear()
  localStorage.clear()
  vi.unstubAllGlobals()
})

function PageWithPreferences({ article = true }: { article?: boolean }) {
  return <StoragePreferencesProvider>
    <Page article={article} />
    <StorageNotice />
    <StorageSettingsButton />
  </StoragePreferencesProvider>
}

it('restores a paused dock without loading audio, applies speed and progress on play, and clears the episode on stop', () => {
  localStorage.setItem(CONSENT_KEY, JSON.stringify({ preferences: true, analytics: false }))
  const before = render(<PageWithPreferences />)
  const audio = before.container.querySelector('audio')!
  const media = mockMedia(audio)
  showCard(first.title, true)
  fireEvent.change(within(screen.getByRole('region', { name: first.title })).getByRole('combobox'), { target: { value: '1.75' } })
  fireEvent.click(screen.getByRole('button', { name: `Воспроизвести — ${first.title}` }))
  expect(audio.playbackRate).toBe(1.75)
  media.duration = 90
  media.readyState = 4
  fireEvent.loadedMetadata(audio)
  audio.currentTime = 38
  fireEvent.click(screen.getByRole('button', { name: `Пауза — ${first.title}` }))
  expect(readAudioProgress()).toMatchObject({ time: 38, rate: 1.75 })
  audio.currentTime = 42
  fireEvent(window, new Event('pagehide'))
  before.unmount()

  const after = render(<PageWithPreferences />)
  const resumedAudio = after.container.querySelector('audio')!
  const resumedMedia = mockMedia(resumedAudio)
  const dock = () => screen.getByRole('region', { name: 'Нижний аудиоплеер' })
  showCard(first.title, true)
  expect(within(dock()).getByRole('slider')).toHaveValue('42')
  expect(within(dock()).getByRole('combobox')).toHaveValue('1.75')
  expect(resumedAudio).not.toHaveAttribute('src')
  expect(resumedAudio.play).not.toHaveBeenCalled()
  fireEvent.click(within(dock()).getByRole('button', { name: `Воспроизвести — ${first.title}` }))
  resumedMedia.duration = 90
  resumedMedia.readyState = 4
  fireEvent.loadedMetadata(resumedAudio)
  expect(resumedAudio.currentTime).toBe(42)
  expect(resumedAudio.playbackRate).toBe(1.75)
  showCard(first.title, false)
  fireEvent.click(within(dock()).getByRole('button', { name: 'Остановить выпуск и сбросить прогресс' }))
  expect(resumedAudio.paused).toBe(true)
  expect(resumedAudio).not.toHaveAttribute('src')
  fireEvent(window, new Event('pagehide'))
  expect(readAudioProgress()).toBeNull()
  expect(screen.queryByRole('region', { name: 'Нижний аудиоплеер' })).toBeNull()
})

it('keeps playing without consent and removes progress when consent is withdrawn', () => {
  const view = render(<PageWithPreferences />)
  const audio = view.container.querySelector('audio')!
  const media = mockMedia(audio)
  showCard(first.title, true)
  fireEvent.click(screen.getByRole('button', { name: 'Только необходимое' }))
  fireEvent.click(screen.getByRole('button', { name: `Воспроизвести — ${first.title}` }))
  media.duration = 90
  media.readyState = 4
  fireEvent.loadedMetadata(audio)
  audio.currentTime = 24
  fireEvent(window, new Event('pagehide'))
  expect(readAudioProgress()).toBeNull()

  fireEvent.click(screen.getByRole('button', { name: 'Настройки хранения' }))
  fireEvent.click(screen.getByRole('checkbox', { name: 'Запоминать тему, скорость и место остановки выпуска' }))
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить выбор' }))
  expect(readAudioProgress()).toMatchObject({ time: 24 })
  fireEvent.click(screen.getByRole('button', { name: 'Настройки хранения' }))
  fireEvent.click(screen.getByRole('button', { name: 'Только необходимое' }))
  fireEvent(window, new Event('pagehide'))
  expect(readAudioProgress()).toBeNull()
  expect(audio.paused).toBe(false)
})

it('retains the same media and position through scroll, pause, seek and route content changes', () => {
  const view = render(<Page />)
  const audio = view.container.querySelector('audio')!
  const media = mockMedia(audio)
  const source = vi.spyOn(audio, 'src', 'set')
  const dock = () => screen.getByRole('region', { name: 'Нижний аудиоплеер' })
  expect(audio.hasAttribute('src')).toBe(false)
  expect(screen.queryByRole('region', { name: 'Нижний аудиоплеер' })).toBeNull()
  showCard(first.title, true)
  fireEvent.click(screen.getByRole('button', { name: `Воспроизвести — ${first.title}` }))
  expect(source).toHaveBeenCalledExactlyOnceWith(first.src)
  expect(screen.getByRole('status')).toHaveTextContent('Загружается аудио')
  media.duration = 90
  media.readyState = 4
  fireEvent.loadedMetadata(audio)
  showCard(first.title, false)
  fireEvent.click(within(dock()).getByRole('button', { name: `Пауза — ${first.title}` }))
  fireEvent.change(within(dock()).getByRole('slider'), { target: { value: '38' } })
  expect(audio.currentTime).toBe(38)
  expect(audio.paused).toBe(true)
  fireEvent.click(within(dock()).getByRole('button', { name: `Воспроизвести — ${first.title}` }))
  view.rerender(<Page article={false} />)
  expect(view.container.querySelector('audio')).toBe(audio)
  expect(within(dock()).getByRole('slider')).toHaveValue('38')
  view.rerender(<Page />)
  showCard(first.title, true)
  expect(screen.queryByRole('region', { name: 'Нижний аудиоплеер' })).toBeNull()
  expect(audio.paused).toBe(false)
  expect(source).toHaveBeenCalledTimes(1)
  fireEvent.click(screen.getByRole('button', { name: `Воспроизвести — ${second.title}` }))
  expect(view.container.querySelectorAll('audio')).toHaveLength(1)
  expect(source).toHaveBeenLastCalledWith(second.src)
})

it('hides the dock on completion and makes a rejected playback retryable', async () => {
  const view = render(<Page />)
  const audio = view.container.querySelector('audio')!
  const media = mockMedia(audio)
  const source = vi.spyOn(audio, 'src', 'set')
  showCard(first.title, true)
  await act(async () => {
    vi.mocked(audio.play).mockRejectedValueOnce(new Error('Unavailable'))
    fireEvent.click(screen.getByRole('button', { name: `Воспроизвести — ${first.title}` }))
  })
  expect(screen.getByRole('status')).toHaveTextContent('Не удалось воспроизвести аудио')
  fireEvent.click(screen.getByRole('button', { name: `Повторить загрузку — ${first.title}` }))
  showCard(first.title, false)
  expect(screen.getByRole('region', { name: 'Нижний аудиоплеер' })).toBeInTheDocument()
  media.ended = true
  fireEvent.ended(audio)
  expect(screen.queryByRole('region', { name: 'Нижний аудиоплеер' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: `Воспроизвести — ${first.title}` }))
  expect(source).toHaveBeenCalledTimes(1)
  expect(audio.play).toHaveBeenCalledTimes(3)
})
