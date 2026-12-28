import type { AreaBooking, AreaShift, CommonArea, Reservation } from '../api/types'
import { t } from '../i18n'

/** What the team is typing about an area, with numbers still as the text of their fields. */
export type AreaDraft = {
  name: string
  hours: string
  capacity: string
  rules: string
  mode: AreaBooking['mode']
  period: AreaBooking['period']
  shifts: AreaShift[]
  link: string
  notes: string
  needsApproval: boolean
  maxPerMonth: string
}

const emptyShift: AreaShift = { name: '', start: '', end: '' }

/** What the form of an area starts with: what is registered, or an area that is not booked and has only one empty shift to fill. */
export function draftOf(area?: CommonArea): AreaDraft {
  const booking = area?.booking
  return {
    name: area?.name ?? '',
    hours: area?.hours ?? '',
    capacity: area?.capacity?.toString() ?? '',
    rules: area?.rules ?? '',
    mode: booking?.mode ?? (area?.needsBooking ? 'Team' : 'None'),
    period: booking?.period ?? 'Day',
    shifts: booking?.shifts.length ? booking.shifts : [emptyShift],
    link: booking?.link ?? '',
    notes: booking?.notes ?? '',
    needsApproval: booking?.needsApproval ?? true,
    maxPerMonth: booking?.maxPerMonth?.toString() ?? '',
  }
}

/** A whole number typed in a field, or null when the field is empty. */
const numberOf = (text: string): number | null => (/^\d+$/.test(text) ? Number.parseInt(text, 10) : null)

/** What is sent to the API for a draft: only what counts for the way the area is booked. */
export function bodyOf(draft: AreaDraft): Omit<CommonArea, 'id' | 'photos'> {
  const team = draft.mode === 'Team'
  return {
    name: draft.name,
    hours: draft.hours,
    capacity: numberOf(draft.capacity),
    needsBooking: draft.mode !== 'None',
    rules: draft.rules,
    booking: {
      mode: draft.mode,
      period: draft.period,
      shifts: team && draft.period === 'Shift' ? draft.shifts : [],
      link: draft.mode === 'Elsewhere' ? draft.link : '',
      notes: draft.mode === 'None' ? '' : draft.notes,
      needsApproval: draft.needsApproval,
      maxPerMonth: team ? numberOf(draft.maxPerMonth) : null,
    },
  }
}

/** How an area is booked, in one line of its card. */
export function bookingSummary(area: Pick<CommonArea, 'needsBooking' | 'booking'>): string {
  if (!area.needsBooking) return t('No booking needed')
  const booking = area.booking
  if (booking?.mode === 'Elsewhere') return t('Booked on another site')
  if (booking?.period === 'Shift') return booking.needsApproval === false ? t('Booked by shift, confirmed at once') : t('Booked by shift, the team confirms')
  return booking?.needsApproval === false ? t('Booked for the whole day, confirmed at once') : t('Booked for the whole day, the team confirms')
}

/** The bookings of an area that still stand from a day on, the nearest first. */
export function openBookings(areaId: string, reservations: readonly Reservation[], today: string): Reservation[] {
  return reservations
    .filter((r) => r.areaId === areaId && r.date >= today && (r.status === 'Pending' || r.status === 'Confirmed'))
    .sort((a, b) => a.date.localeCompare(b.date))
}

/**
 * What a resident who asks about the area is told, line by line, from what the team is typing.
 * @remarks The name of the area is not one of the lines: the screen draws it in bold above them. There is always the line
 * that tells how the area is booked.
 */
export function areaMessage(draft: AreaDraft): string[] {
  const lines: string[] = []
  const hours = draft.hours.trim()
  if (hours) lines.push(t('Hours: {{hours}}', { hours }))
  const capacity = numberOf(draft.capacity)
  if (capacity) lines.push(t('It fits {{count}} people.', { count: capacity }))
  if (draft.mode === 'None') lines.push(t('It does not have to be booked.'))
  if (draft.mode === 'Elsewhere') {
    const link = draft.link.trim()
    lines.push(link ? t('The booking is made on another site: {{link}}', { link }) : t('The booking is made on another site.'))
  }
  if (draft.mode === 'Team') {
    const shifts = draft.shifts.filter((s) => s.name.trim())
      .map((s) => (s.start && s.end ? t('{{name}} ({{start}} to {{end}})', { name: s.name.trim(), start: s.start, end: s.end }) : s.name.trim()))
    const takes = draft.period !== 'Shift' ? t('Each booking takes the whole day.')
      : shifts.length ? t('Each booking takes one shift: {{shifts}}.', { shifts: shifts.join(', ') })
      : t('Each booking takes one shift.')
    lines.push(`${takes} ${draft.needsApproval ? t('The management team confirms the request.') : t('If it is free, it is confirmed at once.')}`)
    const limit = numberOf(draft.maxPerMonth)
    if (limit) lines.push(t('Each person books it at most {{count}} times a month.', { count: limit }))
  }
  if (draft.mode !== 'None' && draft.notes.trim()) lines.push(draft.notes.trim())
  if (draft.rules.trim()) lines.push(draft.rules.trim())
  return lines
}
