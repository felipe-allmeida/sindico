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

export interface TicketMessage {
  id: string
  fromTeam: boolean
  mine: boolean
  body: string
  at: string
}

export interface TicketDetails {
  ticket: Ticket
  messages: TicketMessage[]
  /** Photos and documents the person sent, for instance by WhatsApp. */
  attachments?: TicketAttachment[]
}

export interface TicketAttachment {
  id: string
  fileName: string
  contentType: string
  size: number
  at: string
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
