import type { Theme } from '@mui/material/styles'
import type { Draw, Reservation } from '../../../api/types'

/** A note under a booking or a field, in the muted colour. */
export const muted = { color: 'text.secondary' } as const

/** A heading the size of the text around it, in the font of the headings. */
export const smallHeading = { fontWeight: 600, fontFamily: (theme: Theme) => theme.typography.title.fontFamily } as const

/** A row of buttons that wraps on a narrow screen. */
export const actions = { display: 'flex', flexWrap: 'wrap', gap: 1 } as const

/** How many other bookings wait for the same day or shift of the same area. */
export function rivalsOf(r: Reservation, all: Reservation[]) {
  if (r.status !== 'Pending') return 0
  return all.filter((o) => o.id !== r.id && o.status === 'Pending' && o.areaId === r.areaId && o.date === r.date && o.shift === r.shift).length
}

export function drawOf(r: Reservation, open: Draw[]) {
  return r.status === 'Pending' ? open.find((d) => d.areaId === r.areaId && d.date === r.date) : undefined
}
