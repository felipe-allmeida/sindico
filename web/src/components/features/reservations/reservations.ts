import type { Theme } from '@mui/material/styles'
import i18n, { t } from '../../../i18n'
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

/** Whether a booking still holds its day: waiting for the team or confirmed. */
export const isOpen = (r: Pick<Reservation, 'status'>) => r.status === 'Pending' || r.status === 'Confirmed'

/** The weekday, the day and the month, such as "sáb., 19/12" in pt-BR. Dates are already dates, so they are formatted in UTC. */
export function dayLabel(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Intl.DateTimeFormat(i18n.language, { timeZone: 'UTC', weekday: 'short', day: '2-digit', month: '2-digit' }).format(Date.UTC(y!, m! - 1, d!))
}

/** The time a booking takes: its shift and hours, or the whole day. */
export function hoursOf(r: Pick<Reservation, 'shift' | 'shiftHours'>): string {
  return r.shift ? `${r.shift} (${r.shiftHours.replace('-', '–')})` : t('Whole day')
}

/** A day or shift of an area that another unit holds or waits for, told without saying who. */
export interface OtherSlot {
  areaId: string
  areaName: string
  date: string
  shift: string
  waiting: boolean
}
