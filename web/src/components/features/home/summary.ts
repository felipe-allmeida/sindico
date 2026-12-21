import { t } from '../../../i18n'
import type { ConversationSummary, Obligations, Statement, Ticket, TicketOverview } from '../../../api/types'
import type { Tone } from '../../design-system/status-tag/StatusTag'
import { monthName } from '../../../lib/dates'
import { categoryLabel } from '../../../lib/labels'
import { formatCents } from '../../../lib/money'

/** One line of the summary of the building: a fact, a word about it, and where to see more. */
export interface SummaryLine {
  key: string
  to: string
  title: string
  detail: string
  tone: Tone
}

export interface SummarySources {
  tickets?: readonly Ticket[]
  overview?: TicketOverview
  conversations?: ConversationSummary
  obligations?: Obligations
  /** The statements of this month and of the one before, when the reader sees the accounts. */
  statement?: Statement
  previousStatement?: Statement
}

/**
 * The building in a few lines, written from the numbers of the system: the requests waiting, what people asked about,
 * how the WhatsApp assistant did, the deadlines and the expenses of the month. Nothing here is written by an AI.
 */
export function buildingSummary(sources: SummarySources): SummaryLine[] {
  const lines: SummaryLine[] = []

  if (sources.tickets) {
    const waiting = sources.tickets.filter((ticket) => ticket.status === 'Open')
    const late = waiting.filter((ticket) => ticket.responseState === 'Overdue').length
    lines.push(waiting.length === 0
      ? { key: 'requests', to: '/tickets', tone: 'good', title: t('Every request has an answer'), detail: t('Nobody is waiting for the team.') }
      : {
          key: 'requests', to: '/tickets?status=Open', tone: late > 0 ? 'bad' : 'wait',
          title: t('{{count}} requests without an answer', { count: waiting.length }),
          detail: late > 0 ? t('{{count}} past the deadline', { count: late }) : t('All still within the deadline'),
        })
  }

  const overview = sources.overview
  if (overview && overview.opened > 0) {
    const top = [...overview.byCategory].sort((a, b) => b.count - a.count)[0]
    lines.push({
      key: 'subjects', to: '/tickets', tone: 'off',
      title: t('{{count}} requests in the last {{days}} days', { count: overview.opened, days: overview.days }),
      detail: [top ? t('Most about {{subject}} ({{count}})', { subject: categoryLabel(top.category), count: top.count }) : '',
        t('{{count}} resolved', { count: overview.resolved })].filter(Boolean).join(' · '),
    })
  }

  const chat = sources.conversations
  if (chat && chat.messages > 0) {
    lines.push({
      key: 'assistant', to: '/conversations', tone: chat.noAnswer > 0 ? 'wait' : 'good',
      title: t('The assistant answered {{count}} questions without the team', { count: chat.answered }),
      detail: `${t('{{count}} people wrote in {{days}} days', { count: chat.people, days: chat.days })} · ${t('{{count}} questions with nothing registered', { count: chat.noAnswer })}`,
    })
  }

  const obligations = sources.obligations
  if (obligations && obligations.open > 0) {
    const toDate = obligations.pending > 0 ? t('{{count}} to be dated', { count: obligations.pending }) : null
    const line = (tone: Tone, title: string, detail: string): SummaryLine => ({ key: 'obligations', to: '/commitments?tab=deadlines', tone, title, detail })
    lines.push(obligations.overdue > 0
      ? line('bad', t('{{count}} obligations overdue.', { count: obligations.overdue }),
        [obligations.dueSoon > 0 ? t('{{count}} more due soon', { count: obligations.dueSoon }) : t('No other due soon'), toDate].filter(Boolean).join(' · '))
      : obligations.dueSoon > 0
        ? line('wait', t('{{count}} obligations due soon', { count: obligations.dueSoon }), toDate ?? t('None overdue'))
        : obligations.pending > 0
          ? line('wait', t('{{count}} obligations to be dated', { count: obligations.pending }), t('None overdue'))
          : line('good', t('Obligations up to date'), t('None overdue')))
  }

  const { statement, previousStatement: before } = sources
  if (statement && statement.incomeCents + statement.expenseCents > 0) {
    const change = before && before.expenseCents > 0 ? Math.round(((statement.expenseCents - before.expenseCents) / before.expenseCents) * 100) : null
    lines.push({
      key: 'expenses', to: '/accounts', tone: 'off',
      title: t('Expenses of {{month}}: {{amount}}', { month: monthName(statement.month), amount: formatCents(statement.expenseCents) }),
      detail: change === null ? t('Income of {{amount}}', { amount: formatCents(statement.incomeCents) })
        : change >= 0 ? t('{{percent}}% above the month before', { percent: change }) : t('{{percent}}% below the month before', { percent: -change }),
    })
  }

  return lines
}
