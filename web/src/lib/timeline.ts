import type { Notice, Ticket, Visit } from '../api/types'

export type EventKind = 'notice' | 'visit' | 'opened' | 'answered' | 'resolved'

/** Something that happened in the building, as the home screen lists it. */
export interface BuildingEvent {
  key: string
  kind: EventKind
  at: string
  subject: string
  to: string
}

/** The latest things that happened, newest first: notices published, visits recorded and each step of a request. Voided visits stay out. */
export function recentEvents(source: { notices?: Notice[]; visits?: Visit[]; tickets?: Ticket[] }, limit: number): BuildingEvent[] {
  const events: BuildingEvent[] = []
  for (const notice of source.notices ?? []) events.push({ key: `n-${notice.id}`, kind: 'notice', at: notice.publishedAt, subject: notice.title, to: '/notices' })
  for (const visit of source.visits ?? []) {
    if (visit.voidReason === null) events.push({ key: `v-${visit.id}`, kind: 'visit', at: visit.recordedAt, subject: visit.notes, to: '/visits' })
  }
  for (const ticket of source.tickets ?? []) {
    const to = `/tickets/${ticket.id}`
    events.push({ key: `o-${ticket.id}`, kind: 'opened', at: ticket.openedAt, subject: ticket.subject, to })
    if (ticket.firstResponseAt) events.push({ key: `a-${ticket.id}`, kind: 'answered', at: ticket.firstResponseAt, subject: ticket.subject, to })
    if (ticket.resolvedAt) events.push({ key: `r-${ticket.id}`, kind: 'resolved', at: ticket.resolvedAt, subject: ticket.subject, to })
  }
  return events.sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || a.key.localeCompare(b.key)).slice(0, Math.max(0, limit))
}
