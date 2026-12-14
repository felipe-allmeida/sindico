import type { Session } from '../../api/types'

// The session lives only in this tab (sessionStorage): closing the tab ends access to the data of the building.
const KEY = 'sindico.session'
// While an administrator is inside a building, the administrator session waits here for the way back.
const ADMIN_KEY = 'sindico.admin'
const listeners = new Set<() => void>()

function read(key: string = KEY): Session | null {
  try {
    const raw = sessionStorage.getItem(key)
    if (!raw) return null
    const session = JSON.parse(raw) as Session
    return new Date(session.expiresAt).getTime() > Date.now() ? session : null
  } catch {
    return null
  }
}

function notify() {
  listeners.forEach((l) => l())
}

export const session = {
  get: () => read(),
  token: () => read()?.token ?? null,
  /** Whether the current session is the administrator one, which belongs to no building. */
  isAdmin: () => read()?.role === 'Admin',
  /** Whether the current session is of an administrator who entered a building and can go back. */
  cameFromAdmin: () => read()?.role !== 'Admin' && read(ADMIN_KEY) !== null,
  set(value: Session) {
    sessionStorage.removeItem(ADMIN_KEY)
    sessionStorage.setItem(KEY, JSON.stringify(value))
    notify()
  },
  /** Swaps the administrator session for one inside a building, keeping the first for the way back. */
  enter(building: Session) {
    const admin = read()
    if (admin?.role === 'Admin') sessionStorage.setItem(ADMIN_KEY, JSON.stringify(admin))
    sessionStorage.setItem(KEY, JSON.stringify(building))
    notify()
  },
  /** Leaves the building and restores the administrator session; false if it has expired. */
  backToAdmin(): boolean {
    const admin = read(ADMIN_KEY)
    sessionStorage.removeItem(ADMIN_KEY)
    if (admin) sessionStorage.setItem(KEY, JSON.stringify(admin))
    else sessionStorage.removeItem(KEY)
    notify()
    return admin !== null
  },
  clear() {
    sessionStorage.removeItem(KEY)
    sessionStorage.removeItem(ADMIN_KEY)
    notify()
  },
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
}
