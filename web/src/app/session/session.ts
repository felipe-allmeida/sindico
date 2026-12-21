import type { Session } from '../../api/types'

// The session lives only in this tab (sessionStorage): closing the tab ends access to the data of the building.
const KEY = 'sindico.session'
// While an administrator is inside a building, the administrator session waits here for the way back.
const ADMIN_KEY = 'sindico.admin'
// A device the person chose to remember keeps here (localStorage, so it outlives the tab) the token that buys a new
// session in the building where it was given, and nothing else.
const DEVICE_KEY = 'sindico.device'
const listeners = new Set<() => void>()

/** A device remembered on this browser: its identifier, the renewal token and the building it renews. */
export type KeptDevice = { id: string; token: string; condoId: string }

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

function readDevice(): KeptDevice | null {
  try {
    const raw = localStorage.getItem(DEVICE_KEY)
    const device = raw ? (JSON.parse(raw) as Partial<KeptDevice>) : null
    return device?.id && device.token && device.condoId ? { id: device.id, token: device.token, condoId: device.condoId } : null
  } catch {
    return null
  }
}

/** Keeps the session in the tab without the renewal token, which only the remembered device holds. */
function write(key: string, { device, ...value }: Session) {
  if (device && value.condoId) localStorage.setItem(DEVICE_KEY, JSON.stringify({ ...device, condoId: value.condoId }))
  sessionStorage.setItem(key, JSON.stringify(value))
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
  /** The device remembered on this browser, or null. */
  device: () => readDevice(),
  set(value: Session) {
    sessionStorage.removeItem(ADMIN_KEY)
    write(KEY, value)
    notify()
  },
  /** Swaps the administrator session for one inside a building, keeping the first for the way back. */
  enter(building: Session) {
    const admin = read()
    if (admin?.role === 'Admin') sessionStorage.setItem(ADMIN_KEY, JSON.stringify(admin))
    write(KEY, building)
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
  /** Ends the session of this tab. A remembered device stays, and renews the session when the panel is opened again. */
  clear() {
    sessionStorage.removeItem(KEY)
    sessionStorage.removeItem(ADMIN_KEY)
    notify()
  },
  /** Forgets the remembered device, so this browser asks to sign in again. */
  forget() {
    localStorage.removeItem(DEVICE_KEY)
  },
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
}
