import i18n, { t } from '../../../i18n'
import type { Obligation, Poll, Reservation } from '../../../api/types'
import type { ListRowDate } from '../../design-system/list-row/ListRow'
import { todayISO } from '../../../lib/dates'
import { turnoutLabel } from '../polls/polls'

/** Something with a date ahead: what it is, a word about it and the screen that holds it. */
export interface UpcomingItem {
  key: string
  day: string
  to: string
  title: string
  detail: string
}

export interface UpcomingSources {
  reservations?: readonly Reservation[]
  polls?: readonly Poll[]
  obligations?: readonly Obligation[]
}

/** How many dates the home screen shows. */
export const upcomingShown = 5

/**
 * What comes in the next days, the nearest first: the bookings already approved, the last day of the open polls and
 * the deadlines of the building that are not yet near. What already waits for the team is not repeated here: a booking
 * enters only once approved, and a deadline near or past stays among what is to resolve. Who booked is never named.
 */
export function upcomingItems(sources: UpcomingSources, today: string = todayISO()): UpcomingItem[] {
  const items: UpcomingItem[] = []
  for (const reservation of sources.reservations ?? []) {
    if (reservation.status !== 'Confirmed' || reservation.date < today) continue
    items.push({
      key: `reservation-${reservation.id}`, day: reservation.date, to: '/reservations',
      title: t('{{area}} booked', { area: reservation.areaName }), detail: reservation.shift || t('The whole day'),
    })
  }
  for (const poll of sources.polls ?? []) {
    if (!poll.isOpen || poll.lastDay < today) continue
    items.push({ key: `poll-${poll.id}`, day: poll.lastDay, to: '/polls', title: t('Poll closes: {{question}}', { question: poll.question }), detail: turnoutLabel(poll) })
  }
  for (const obligation of sources.obligations ?? []) {
    if (obligation.state !== 'Ok' || obligation.dueDate === null || obligation.dueDate < today) continue
    items.push({ key: `obligation-${obligation.id}`, day: obligation.dueDate, to: '/commitments?tab=deadlines', title: obligation.title, detail: t('Deadline of the building') })
  }
  return items.sort((a, b) => a.day.localeCompare(b.day)).slice(0, upcomingShown)
}

/** A day as the start of a row: the number over the month in a few letters. */
export function rowDate(day: string): ListRowDate {
  const date = new Date(`${day}T12:00:00Z`)
  return {
    day: String(date.getUTCDate()),
    month: new Intl.DateTimeFormat(i18n.language, { timeZone: 'UTC', month: 'short' }).format(date).replace('.', ''),
  }
}
