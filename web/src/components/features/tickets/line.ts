import type { Ticket, TicketLine } from '../../../api/types'
import { t } from '../../../i18n'
import { daysBetween, shortDate, timeOfDay, todayISO } from '../../../lib/dates'
import { ticketStatusLabel, unitLabel } from '../../../lib/labels'

/** How a request stands, as the icon of its line says it. */
export type Standing = 'urgent' | 'late' | 'waiting' | 'answered' | 'resolved'

/** Where a request stands: resolved, urgent, past the deadline without an answer, waiting for the team, or answered. */
export function standingOf(ticket: Pick<Ticket, 'status' | 'urgent' | 'responseState'>): Standing {
  if (ticket.status === 'Resolved') return 'resolved'
  if (ticket.urgent) return 'urgent'
  if (ticket.responseState === 'Overdue') return 'late'
  return ticket.status === 'Open' ? 'waiting' : 'answered'
}

/** The name of a standing, for who does not see the icon. The team reads "no answer"; the person who opened it, "waiting". */
export function standingLabel(standing: Standing, team: boolean): string {
  switch (standing) {
    case 'urgent': return t('Urgent')
    case 'late': return t('Late')
    case 'waiting': return team ? t('No answer yet') : t('Waiting for an answer')
    case 'answered': return t('Answered')
    case 'resolved': return ticketStatusLabel('Resolved')
  }
}

/** An instant in few characters: the hour, as 13h41, when it is today, and the day, as 24/12, when it is not. */
export function shortWhen(instant: string, now: Date = new Date()): string {
  const day = todayISO(new Date(instant))
  return daysBetween(day, todayISO(now)) === 0 ? timeOfDay(instant).replace(':', 'h') : shortDate(day)
}

/**
 * What the end of a line says about time: until when the team has to answer, since when it is late, or, once the
 * first answer was given, when the request last moved.
 */
export function deadlineOf(line: Pick<TicketLine, 'ticket' | 'lastMessage'>, now: Date = new Date()): { text: string; late: boolean } {
  const { ticket } = line
  if (ticket.status !== 'Resolved' && ticket.responseState === 'Overdue') return { text: t('due since {{when}}', { when: shortWhen(ticket.responseDueAt, now) }), late: true }
  if (ticket.status !== 'Resolved' && ticket.responseState === 'Running') return { text: t('due by {{when}}', { when: shortWhen(ticket.responseDueAt, now) }), late: false }
  return { text: shortWhen(ticket.resolvedAt ?? line.lastMessage?.at ?? ticket.firstResponseAt ?? ticket.openedAt, now), late: false }
}

/** The start of the last message, with who of the team wrote it in front: "You:", the first name, or "Team:". */
export function lastWords(line: Pick<TicketLine, 'lastMessage'>): string {
  const last = line.lastMessage
  if (!last) return ''
  if (last.mine) return t('You: {{text}}', { text: last.excerpt })
  if (last.fromTeam) return t('{{name}}: {{text}}', { name: last.authorName || t('Team'), text: last.excerpt })
  return last.excerpt
}

/** The units of the person who opened the request, as the team reads them; empty for anyone else. */
export function placeOf(line: Pick<TicketLine, 'units'>): string {
  return line.units.map(unitLabel).join(', ')
}

/** Whether the person wrote after the team had answered, and still waits: the blue dot before the subject. */
export function wroteBack(ticket: Pick<Ticket, 'status' | 'firstResponseAt'>): boolean {
  return ticket.status === 'Open' && ticket.firstResponseAt !== null
}
