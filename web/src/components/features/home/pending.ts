import { t } from '../../../i18n'
import type { ConversationSummary, CustomCommitment, Obligation, Reservation, Statement, Ticket, TicketOverview } from '../../../api/types'
import type { IconName } from '../../design-system/icon/Icon'
import { daysBetween, monthName, shortDate, todayISO } from '../../../lib/dates'
import { obligationLabel, responseLabel, ticketStatusLabel } from '../../../lib/labels'

/** Something that asks the team for action now: what it is, where it is handled and how urgent it is. */
export interface PendingItem {
  key: string
  to: string
  title: string
  /** How it stands and what is expected of the person, such as "To approve" or the deadline of the answer. */
  detail: string
  /** Red when a deadline already passed; yellow when it still asks for attention. */
  tone: 'bad' | 'wait'
  /** The icon of the screen it opens, the same as in the menu. */
  icon: IconName
  /** Whether it is a request that cannot wait. */
  urgent?: boolean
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
  /** Whether the building still has to tell what it has, asked only of who may answer. */
  profileMissing?: boolean
  /** Whether the building has no unit yet, told only to who may register them. */
  noUnits?: boolean
}

/**
 * Everything waiting for the team, the late first: urgent requests not yet resolved, at the very top, requests nobody
 * answered and those open for long, bookings to decide, deadlines of the building near or past, commitments marked as
 * not kept, expenses without a receipt, the questions the WhatsApp assistant could not answer, in one line, the first
 * steps of a building (what it has, its units) and units nobody can open a request from. Each one opens the screen
 * where it is handled, and says there what is expected instead of naming an action.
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
      detail: `${t('Urgent')} · ${ticket.status === 'Open' ? responseLabel(ticket, now) : ticketStatusLabel(ticket.status)}`,
      tone: 'bad', icon: 'MailOpen', urgent: true,
    })
  }

  for (const ticket of sources.tickets ?? []) {
    if (ticket.status !== 'Open' || listed.has(ticket.id)) continue
    listed.add(ticket.id)
    items.push({
      key: `ticket-${ticket.id}`, to: `/tickets/${ticket.id}`, title: ticket.subject,
      detail: responseLabel(ticket, now),
      tone: ticket.responseState === 'Overdue' ? 'bad' : 'wait', icon: 'MailOpen',
    })
  }

  for (const ticket of sources.overview?.oldest ?? []) {
    if (listed.has(ticket.id) || ticket.status === 'Resolved') continue
    items.push({
      key: `stalled-${ticket.id}`, to: `/tickets/${ticket.id}`, title: ticket.subject,
      detail: t('Open for {{count}} days', { count: daysBetween(todayISO(new Date(ticket.openedAt)), today) }),
      tone: 'wait', icon: 'MailOpen',
    })
  }

  for (const reservation of sources.reservations ?? []) {
    if (reservation.status !== 'Pending') continue
    items.push({
      key: `reservation-${reservation.id}`, to: '/reservations', title: `${reservation.areaName} · ${shortDate(reservation.date)}`,
      detail: [t('To approve'), reservation.shift].filter(Boolean).join(' · '),
      tone: 'wait', icon: 'Calendar',
    })
  }

  for (const obligation of sources.obligations ?? []) {
    if (obligation.state !== 'Overdue' && obligation.state !== 'DueSoon') continue
    items.push({
      key: `obligation-${obligation.id}`, to: '/commitments?tab=deadlines', title: obligation.title,
      detail: obligationLabel(obligation, today), tone: obligation.state === 'Overdue' ? 'bad' : 'wait', icon: 'Checklist',
    })
  }

  for (const commitment of sources.custom ?? []) {
    if (commitment.kept !== false) continue
    items.push({ key: `commitment-${commitment.id}`, to: '/commitments?tab=contract', title: commitment.text, detail: t('Not kept this month'), tone: 'bad', icon: 'Checklist' })
  }

  const statement = sources.statement
  if (statement && statement.expenses > statement.withReceipt) {
    items.push({
      key: 'receipts', to: '/accounts', title: t('{{count}} expenses without a receipt', { count: statement.expenses - statement.withReceipt }),
      detail: t('In {{month}}', { month: monthName(statement.month) }), tone: 'wait', icon: 'Wallet',
    })
  }

  // The questions are answered in one place, so they take one line however many they are.
  const questions = sources.conversations?.noAnswer ?? 0
  if (questions > 0) {
    items.push({
      key: 'questions', to: '/info', title: t('{{count}} questions without an answer', { count: questions }),
      detail: t('On WhatsApp'), tone: 'wait', icon: 'Info',
    })
  }

  if (sources.profileMissing) {
    items.push({ key: 'profile', to: '/obligations/catalog', title: t('Tell what the building has'), detail: t('To answer'), tone: 'wait', icon: 'Checklist' })
  }

  if (sources.noUnits) {
    items.push({ key: 'no-units', to: '/units', title: t('Start with the units'), detail: t('To register'), tone: 'wait', icon: 'Building' })
  }

  if (sources.unitsWithoutResident) {
    items.push({
      key: 'units', to: '/units', title: t('{{count}} units without anyone linked', { count: sources.unitsWithoutResident }),
      detail: t('Cannot open a request'), tone: 'wait', icon: 'Building',
    })
  }

  // The sort keeps the order within each tone, so the oldest deadline of the requests stays first.
  return items.sort((a, b) => (a.tone === b.tone ? 0 : a.tone === 'bad' ? -1 : 1))
}
