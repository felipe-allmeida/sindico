// The requests: the list, one request, its messages and how the response commitment was kept.
import type { DayRange } from './shared'

export type TicketStatus = 'Open' | 'Answered' | 'Resolved'

export type TicketCategory = 'Maintenance' | 'Billing' | 'Neighbors' | 'CommonAreas' | 'Documents' | 'Other'

export type ResponseState = 'Running' | 'Overdue' | 'OnTime' | 'Late'

export interface Ticket {
  id: string
  number: number
  subject: string
  category: TicketCategory
  status: TicketStatus
  openedByUserId: string
  openedAt: string
  responseDueAt: string
  firstResponseAt: string | null
  resolvedAt: string | null
  responseState: ResponseState
  /** Reports something that cannot wait; the team marks and unmarks it. */
  urgent: boolean
  /** When the team was alerted by e-mail that the request is urgent, by the server clock. */
  alertedAt: string | null
}

/** The last message of a request, as a line of the list shows it. */
export interface TicketLastMessage {
  fromTeam: boolean
  mine: boolean
  /** The first name of the colleague who wrote it; only the team receives it. */
  authorName: string | null
  /** The start of the text, in one line. */
  excerpt: string
  at: string
}

/** One request in the list: who opened it and the units come only to the team. */
export interface TicketLine {
  ticket: Ticket
  openerName: string | null
  units: { part: string; block: string; number: string }[]
  lastMessage: TicketLastMessage | null
}

/** One stretch of the list of requests. */
export interface TicketPage {
  /** How many requests the list holds, with the status asked for. */
  total: number
  /** How many requests each status holds under the other filters. */
  counts: { all: number; open: number; answered: number; resolved: number }
  items: TicketLine[]
  /** The protocol number that brings the next stretch, or null at the end. */
  next: number | null
}

/** Who wrote a message of a request: the person who opened it, the team or the assistant. */
export type MessageOrigin = 'Person' | 'Team' | 'Assistant'

export interface TicketMessage {
  id: string
  origin: MessageOrigin
  mine: boolean
  /** Who wrote it: always sent for the team's answers, sent only to the team for the person's, never for the assistant's. */
  authorName: string | null
  /** The role of who answered for the team, as it was when the answer was sent. */
  authorRole: string | null
  body: string
  at: string
}

export type TicketEventKind = 'Opened' | 'OpenedUrgent' | 'TeamAlerted' | 'FirstResponse' | 'MarkedUrgent' | 'UnmarkedUrgent' | 'Resolved' | 'Reopened'

/** Something that happened to a request, other than a message. */
export interface TicketEvent {
  kind: TicketEventKind
  at: string
  /** Who did it; null when the system did. */
  actorName: string | null
  /** Done in the conversation with the assistant, outside the site. */
  throughAssistant: boolean
}

export interface TicketDetails {
  ticket: Ticket
  messages: TicketMessage[]
  /** Photos and documents the person sent, for instance by WhatsApp. */
  attachments?: TicketAttachment[]
  /** What happened to the request; only the team receives it. */
  events?: TicketEvent[] | null
}

export interface TicketAttachment {
  id: string
  fileName: string
  contentType: string
  size: number
  at: string
  /** Who sent it: the person who opened the request or the team. */
  origin?: MessageOrigin
  mine?: boolean
}

export interface TicketSummary extends Partial<DayRange> {
  month: string
  targetHours: number
  opened: number
  onTime: number
  late: number
  running: number
  overdue: number
  onTimePercent: number | null
  /** The same counts for the period before; nothing when no request was opened in it. */
  previous?: (DayRange & { opened: number; onTime: number; late: number; running: number; overdue: number; onTimePercent: number | null }) | null
}

export interface TicketOverview {
  days: number
  stalledDays: number
  stalled: number
  oldest: { id: string; number: number; subject: string; status: TicketStatus; openedAt: string }[]
  opened: number
  byCategory: { category: TicketCategory; count: number }[]
  resolved: number
  averageResolutionHours: number | null
  from?: string
  to?: string
  /** The requests of the period before; nothing when none was opened or resolved in it. */
  previous?: (DayRange & { opened: number; resolved: number; averageResolutionHours: number | null }) | null
}
