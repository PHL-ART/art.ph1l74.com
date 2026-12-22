'use client'

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { CONSENT_KEY, THEME_KEY, parseStorageConsent, readBrowserStorage, writeBrowserStorage, type StorageConsent } from '@/shared/lib/browserStorage'
import { Analytics, analyticsVendors } from './Analytics'
import styles from './storagePreferences.module.css'

const necessaryOnly: StorageConsent = { preferences: false, analytics: false }
type Theme = 'dark' | 'light'
const StorageContext = createContext<{
  consent: StorageConsent | null | undefined
  update: (consent: StorageConsent) => void
  openSettings: boolean
  setOpenSettings: (open: boolean) => void
  theme: Theme
  setTheme: (theme: Theme) => void
}>({ consent: undefined, update: () => {}, openSettings: false, setOpenSettings: () => {}, theme: 'dark', setTheme: () => {} })

export function useStoragePreferences() {
  return useContext(StorageContext)
}

export function StoragePreferencesProvider({ children }: { children: ReactNode }) {
  const [consent, setConsent] = useState<StorageConsent | null>()
  const [openSettings, setOpenSettings] = useState(false)
  const [theme, setTheme] = useState<Theme>()

  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark')
    setConsent(parseStorageConsent(readBrowserStorage(CONSENT_KEY)))
    function sync(event: StorageEvent) {
      if (event.key !== CONSENT_KEY && event.key !== null) return
      const next = parseStorageConsent(event.newValue)
      setConsent(next)
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  useEffect(() => {
    if (theme) document.documentElement.dataset.theme = theme
    if (consent && theme) writeBrowserStorage(THEME_KEY, consent.preferences ? theme : null)
  }, [consent, theme])

  function update(next: StorageConsent) {
    writeBrowserStorage(CONSENT_KEY, JSON.stringify(next))
    if (!next.preferences) writeBrowserStorage(THEME_KEY, null)
    setConsent(next)
    setOpenSettings(false)
  }

  return <StorageContext.Provider value={{ consent, update, openSettings, setOpenSettings, theme: theme ?? 'dark', setTheme }}>
    {children}
    <Analytics allowed={consent === undefined ? undefined : consent?.analytics === true} />
  </StorageContext.Provider>
}

export function StorageSettingsButton() {
  const { setOpenSettings } = useStoragePreferences()
  return <button type="button" className={styles.settings} onClick={() => setOpenSettings(true)}>
    Настройки хранения
  </button>
}

export function StorageNotice() {
  const { consent, update, openSettings, setOpenSettings } = useStoragePreferences()
  if (!openSettings && consent !== null) return null
  return <StorageOptions key={String(openSettings)} consent={consent ?? necessaryOnly} focusOnOpen={openSettings}
    dismiss={consent ? () => setOpenSettings(false) : undefined} update={update} />
}

function StorageOptions({ consent, focusOnOpen, dismiss, update }: {
  consent: StorageConsent
  focusOnOpen: boolean
  dismiss?: () => void
  update: (consent: StorageConsent) => void
}) {
  const [preferences, setPreferences] = useState(consent.preferences)
  const [analytics, setAnalytics] = useState(consent.analytics)
  const firstOption = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!focusOnOpen) return
    const trigger = document.activeElement
    firstOption.current?.focus({ preventScroll: true })
    return () => { if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true }) }
  }, [focusOnOpen])

  return <section role="dialog" aria-labelledby="storage-notice-title" className={styles.notice}
    onKeyDown={event => { if (event.key === 'Escape') dismiss?.() }}>
    <div className={styles.heading}>
      <h2 id="storage-notice-title">Cookies и данные в браузере</h2>
      {dismiss && <button type="button" className={styles.close} aria-label="Закрыть настройки хранения" onClick={dismiss}>×</button>}
    </div>
    <p>Сайт запоминает ваш выбор. Вход в студию использует служебные cookies.</p>
    <label className={styles.option}>
      <input ref={firstOption} type="checkbox" checked={preferences} onChange={event => setPreferences(event.currentTarget.checked)} />
      <span>Запоминать тему, скорость и место остановки выпуска</span>
    </label>
    {analyticsVendors && <label className={styles.option}>
      <input type="checkbox" checked={analytics} onChange={event => setAnalytics(event.currentTarget.checked)} />
      <span>Разрешить аналитику посещений ({analyticsVendors})</span>
    </label>}
    <div className={styles.actions}>
      <button type="button" onClick={() => update(necessaryOnly)}>Только необходимое</button>
      <button type="button" onClick={() => update({ preferences, analytics: Boolean(analyticsVendors) && analytics })}>Сохранить выбор</button>
    </div>
  </section>
}
