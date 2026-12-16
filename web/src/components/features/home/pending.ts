import { t } from '../../../i18n'
import type { ConversationSummary, CustomCommitment, Obligation, Reservation, Statement, Ticket, TicketOverview } from '../../../api/types'
import { daysBetween, monthName, shortDate, todayISO, whenLabel } from '../../../lib/dates'
import { obligationLabel, responseLabel, ticketStatusLabel } from '../../../lib/labels'

/** Something that asks the team for action now: what it is, where it is handled and how urgent it is. */
export interface PendingItem {
  key: string
  to: string
  title: string
  detail: string
  /** Red when a deadline already passed; yellow when it still asks for attention. */
  tone: 'bad' | 'wait'
}

/** What the home screen knows about the building; a part the reader may not see is left out. */
export interface PendingSources {
  tickets?: readonly Ticket[]
  overview?: TicketOverview
  reservations?: readonly Reservation[]
  obligations?: readonly Obligation[]
  /** The commitments written by the manager, as marked in the current month. */
  custom?: readonly CustomCommitment[]
  /** The statement of the current month, when the receipt of each expense is promised. */
  statement?: Statement
  conversations?: ConversationSummary
  unitsWithoutResident?: number
}

/**
 * Everything waiting for the team, the late first: urgent requests not yet resolved, at the very top, requests nobody
 * answered and those open for long, bookings to decide, deadlines of the building near or past, commitments marked as
 * not kept, expenses without a receipt, questions the WhatsApp assistant could not answer, and units nobody can open a
 * request from.
 */
export function pendingItems(sources: PendingSources, now: Date = new Date()): PendingItem[] {
  const today = todayISO(now)
  const items: PendingItem[] = []
  const listed = new Set<string>()

  // An urgent request leads the list until it is resolved, answered or not.
  for (const ticket of sources.tickets ?? []) {
    if (!ticket.urgent || ticket.status === 'Resolved') continue
    listed.add(ticket.id)
    items.push({
      key: `ticket-${ticket.id}`, to: `/tickets/${ticket.id}`, title: ticket.subject,
      detail: `${t('Urgent request')} · ${ticket.status === 'Open' ? responseLabel(ticket, now) : ticketStatusLabel(ticket.status)}`,
      tone: 'bad',
    })
  }

  for (const ticket of sources.tickets ?? []) {
    if (ticket.status !== 'Open' || listed.has(ticket.id)) continue
    listed.add(ticket.id)
    items.push({
      key: `ticket-${ticket.id}`, to: `/tickets/${ticket.id}`, title: ticket.subject,
      detail: `${t('Request without an answer')} · ${responseLabel(ticket, now)}`,
      tone: ticket.responseState === 'Overdue' ? 'bad' : 'wait',
    })
  }

  for (const ticket of sources.overview?.oldest ?? []) {
    if (listed.has(ticket.id) || ticket.status === 'Resolved') continue
    items.push({
      key: `stalled-${ticket.id}`, to: `/tickets/${ticket.id}`, title: ticket.subject,
      detail: t('Request open for {{count}} days', { count: daysBetween(todayISO(new Date(ticket.openedAt)), today) }),
      tone: 'wait',
    })
  }

  for (const reservation of sources.reservations ?? []) {
    if (reservation.status !== 'Pending') continue
    items.push({
      key: `reservation-${reservation.id}`, to: '/reservations', title: `${reservation.areaName} · ${shortDate(reservation.date)}`,
      detail: [t('Booking waiting for an answer'), reservation.shift].filter(Boolean).join(' · '),
      tone: 'wait',
    })
  }

  for (const obligation of sources.obligations ?? []) {
    if (obligation.state !== 'Overdue' && obligation.state !== 'DueSoon') continue
    items.push({
      key: `obligation-${obligation.id}`, to: '/commitments?tab=deadlines', title: obligation.title,
      detail: obligationLabel(obligation, today), tone: obligation.state === 'Overdue' ? 'bad' : 'wait',
    })
  }

  for (const commitment of sources.custom ?? []) {
    if (commitment.kept !== false) continue
    items.push({ key: `commitment-${commitment.id}`, to: '/commitments?tab=contract', title: commitment.text, detail: t('Commitment marked as not kept this month'), tone: 'bad' })
  }

  const statement = sources.statement
  if (statement && statement.expenses > statement.withReceipt) {
    items.push({
      key: 'receipts', to: '/accounts', title: t('{{count}} expenses without a receipt', { count: statement.expenses - statement.withReceipt }),
      detail: t('In {{month}}', { month: monthName(statement.month) }), tone: 'wait',
    })
  }

  for (const question of sources.conversations?.unanswered ?? []) {
    items.push({
      key: `question-${question.userId}-${question.at}`, to: `/conversations/${question.userId}`, title: question.text,
      detail: `${t('Question on WhatsApp without an answer')} · ${whenLabel(question.at, now)}`, tone: 'wait',
    })
  }

  if (sources.unitsWithoutResident) {
    items.push({
      key: 'units', to: '/units', title: t('{{count}} units without anyone linked', { count: sources.unitsWithoutResident }),
      detail: t('Nobody in these units can open a request yet.'), tone: 'wait',
    })
  }

  // The sort keeps the order within each tone, so the oldest deadline of the requests stays first.
  return items.sort((a, b) => (a.tone === b.tone ? 0 : a.tone === 'bad' ? -1 : 1))
}
