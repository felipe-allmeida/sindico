import type { Session } from '../api/types'

// The session lives only in this tab (sessionStorage): closing the tab ends access to health data.
const KEY = 'sindico.session'
const listeners = new Set<() => void>()

function read(): Session | null {
  try {
    const raw = sessionStorage.getItem(KEY)
    if (!raw) return null
    const session = JSON.parse(raw) as Session
    return new Date(session.expiresAt).getTime() > Date.now() ? session : null
  } catch {
    return null
  }
}

export const session = {
  get: read,
  token: () => read()?.token ?? null,
  set(value: Session) {
    sessionStorage.setItem(KEY, JSON.stringify(value))
    listeners.forEach((l) => l())
  },
  clear() {
    sessionStorage.removeItem(KEY)
    listeners.forEach((l) => l())
  },
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
}
