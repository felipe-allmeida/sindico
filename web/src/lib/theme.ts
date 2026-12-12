import { useSyncExternalStore } from 'react'

/** The look the person picked: the one of the device, light or dark. */
export type Theme = 'system' | 'light' | 'dark'

export const themes: readonly Theme[] = ['system', 'light', 'dark']

/** The key in local storage, also read by public/theme.js before the page is drawn. */
const key = 'theme'
const listeners = new Set<() => void>()

function isTheme(value: unknown): value is Theme {
  return themes.includes(value as Theme)
}

/** The theme picked on this device, or the one of the device when none was picked or storage is blocked. */
export function readTheme(): Theme {
  try {
    const stored = localStorage.getItem(key)
    return isTheme(stored) ? stored : 'system'
  } catch {
    return 'system'
  }
}

/** Keeps the choice on this device and applies it to the page at once. */
export function setTheme(theme: Theme) {
  try {
    if (theme === 'system') localStorage.removeItem(key)
    else localStorage.setItem(key, theme)
  } catch {
    // Storage may be blocked: the choice then lasts until the page is reloaded.
  }
  if (theme === 'system') delete document.documentElement.dataset.theme
  else document.documentElement.dataset.theme = theme
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** The theme picked, kept up to date when it changes anywhere on the page. */
export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, () => document.documentElement.dataset.theme as Theme | undefined ?? readTheme(), () => 'system')
}
