import type { AreaBooking, AreaClosure, AreaShift, CommonArea, Reservation } from '../api/types'
import { shortDate } from './dates'
import { t } from '../i18n'
import { hourText, inWeekOrder, isTime, scheduleSummary, type DayHours } from './weekHours'

/** What the team is typing about an area, with numbers still as the text of their fields. */
export type AreaDraft = {
  name: string
  hours: string
  /** The days the area opens, each with its hours; none while the hours were not told day by day. */
  schedule: DayHours[]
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
    schedule: area?.schedule ?? [],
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
export function bodyOf(draft: AreaDraft): Omit<CommonArea, 'id' | 'photos' | 'status'> {
  const team = draft.mode === 'Team'
  return {
    name: draft.name,
    hours: draft.hours,
    schedule: inWeekOrder(draft.schedule),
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

/** Whether every day that opens has both of its times typed. */
export const scheduleComplete = (schedule: readonly DayHours[]): boolean => schedule.every((d) => isTime(d.opens) && isTime(d.closes))

/** The hours of an area in one line: the days told one by one when there are any, or the text from before them. */
export function hoursSummary(area: Pick<CommonArea, 'hours' | 'schedule'>): string {
  return area.schedule?.length ? scheduleSummary(area.schedule) : area.hours
}

/**
 * How an area stands now, in the words and the colour of its tag: open is right, everything else asks for attention.
 * @returns Nothing when the API did not tell how the area stands.
 */
export function areaStatus(area: Pick<CommonArea, 'status'>): { tone: 'good' | 'wait' | 'bad'; text: string } | null {
  const status = area.status
  if (!status) return null
  if (status.state === 'ClosedUntil' && status.until) return { tone: 'bad', text: t('Closed until {{date}}', { date: shortDate(status.until) }) }
  if (status.state === 'Open') return { tone: 'good', text: status.at ? t('Open until {{time}}', { time: hourText(status.at) }) : t('Open now') }
  if (status.state === 'OpensLater' && status.at) return { tone: 'wait', text: t('Opens at {{time}}', { time: hourText(status.at) }) }
  if (status.state === 'MissingHours') return { tone: 'wait', text: t('Hours missing') }
  return { tone: 'wait', text: t('Closed today') }
}

/** The closure of an area when it holds on a day, which is when the area is closed by it. */
export function closedOn(area: Pick<CommonArea, 'closure'>, day: string): AreaClosure | null {
  const closure = area.closure
  return closure && closure.firstDay <= day && day <= closure.lastDay ? closure : null
}

/** A booking in a few words, for a list of the ones a closure cancels: its day, and its shift when it has one. */
export function bookingDay(booking: Pick<Reservation, 'date' | 'shift'>): string {
  return booking.shift ? t('{{date}} ({{shift}})', { date: shortDate(booking.date), shift: booking.shift }) : shortDate(booking.date)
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
export function areaMessage(draft: AreaDraft, closed?: AreaClosure | null): string[] {
  const lines: string[] = []
  const days = draft.schedule.filter((d) => isTime(d.opens) && isTime(d.closes))
  const hours = draft.hours.trim()
  if (closed) {
    const until = t('It is closed until {{date}}.', { date: shortDate(closed.lastDay) })
    lines.push(closed.reason ? `${until} ${t('Reason: {{reason}}', { reason: closed.reason })}` : until)
  }
  const week = scheduleSummary(days).replace(/^./, (first) => first.toLowerCase())
  if (days.length) lines.push(closed ? t('After that, it is open {{hours}}.', { hours: week }) : t('It is open {{hours}}.', { hours: week }))
  else if (hours) lines.push(t('Hours: {{hours}}', { hours }))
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
