export function readBrowserStorage(key: string) {
  try { return window.localStorage.getItem(key) } catch { return null }
}

export function writeBrowserStorage(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key)
    else window.localStorage.setItem(key, value)
  } catch {
    // The site still works when storage is disabled or full.
  }
}

export const CONSENT_KEY = 'phl-browser-consent'
export const THEME_KEY = 'theme'

export type StorageConsent = { preferences: boolean; analytics: boolean }

export function parseStorageConsent(raw: string | null): StorageConsent | null {
  try {
    const value = raw && JSON.parse(raw)
    return typeof value?.preferences === 'boolean' && typeof value.analytics === 'boolean' ? value : null
  } catch {
    return null
  }
}

// Inline before paint so a previously allowed light theme does not flash dark.
export const restoreThemeScript = `(function () {
  try {
    var consent = JSON.parse(localStorage.getItem('${CONSENT_KEY}'));
    if (consent && consent.preferences === true && localStorage.getItem('${THEME_KEY}') === 'light') {
      document.documentElement.setAttribute('data-theme', 'light');
    }
  } catch {}
})()`
