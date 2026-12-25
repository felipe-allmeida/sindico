// What the hooks of more than one module use: the keys of the cache, how often the panel asks again and what a change invalidates.
import { useQueryClient } from '@tanstack/react-query'
import type { DayRange } from '../types'

// The panel reloads data every minute; there are no live updates.
export const everyMinute = 60_000

export const keys = {
  me: ['me'] as const,
  devices: ['me', 'devices'] as const,
  dashboard: ['dashboard'] as const,
  units: ['units'] as const,
  /** Everything the screen of the units reads: the layout, the map, the cards and each unit. */
  unitScreen: ['unit-screen'] as const,
  myUnits: ['my-units'] as const,
  members: ['members'] as const,
  employees: ['employees'] as const,
  tickets: ['tickets'] as const,
  finance: ['finance'] as const,
  building: ['building'] as const,
  service: ['service'] as const,
  adminCondos: ['admin-condos'] as const,
}

/** Every change to units or people invalidates the lists and the home screen. */
export function useRefresh() {
  const client = useQueryClient()
  return () => {
    for (const queryKey of [keys.units, keys.members, keys.dashboard, keys.myUnits, keys.unitScreen]) void client.invalidateQueries({ queryKey })
  }
}

/** The dates of a period as the API reads them in an address. */
export const between = (range: DayRange) => `from=${range.from}&to=${range.to}`

/** Every change to obligations, notices or documents invalidates the three lists. */
export function useRefreshBuilding() {
  const client = useQueryClient()
  return () => void client.invalidateQueries({ queryKey: keys.building })
}
