import i18n, { t } from '../../../i18n'
import type { ConversationSummary, Entry, ExpenseCategory, Statement, TicketOverview, TicketSummary } from '../../../api/types'
import { shortDate } from '../../../lib/dates'
import { categoryLabel, entryCategoryLabel } from '../../../lib/labels'
import { formatCents } from '../../../lib/money'
import type { Flow } from './cash'

/** One question about the month, already answered: the answer, a line of detail and the screen that tells more. */
export interface SummaryAnswer {
  key: 'cash' | 'late' | 'costs' | 'assistant' | 'deadline' | 'subjects'
  to: string
  question: string
  answer: string
  detail?: string
}

export interface MonthSources {
  /** The current month, as YYYY-MM. */
  month: string
  /** The balance of the accounts now, the one at the end of the month before and the day of the last statement. */
  balance?: { cents: number; beforeCents: number | null; day: string }
  /** What came in and went out in the month. */
  flow?: Flow
  /** What the units owe, as the last statement told, and the fees received in the month. */
  late?: { cents: number; feesCents: number }
  /** The statements of the two last closed months, the older first. */
  closed?: readonly [Statement | undefined, Statement | undefined]
  conversations?: ConversationSummary
  tickets?: TicketSummary
  overview?: TicketOverview
  /** The requests of the month before, for the subject people talked about then. */
  overviewBefore?: TicketOverview
}

/** From this share of asks answered without the team on, the answer starts with "Yes". */
export const copes = 70

/** A month by its name alone, such as "dezembro" in pt-BR. */
export const monthWord = (month: string) => new Intl.DateTimeFormat(i18n.language, { timeZone: 'UTC', month: 'long' }).format(new Date(`${month}-01T12:00:00Z`))

/**
 * How an amount moved since a day, in words: in percent, or in reais when it more than doubled or when the amount of
 * before was zero or negative, which a percent cannot tell.
 */
export function sinceLabel(nowCents: number, beforeCents: number, day: string, percent = true): string {
  const diff = nowCents - beforeCents
  const date = shortDate(day)
  if (diff === 0) return t('the same as on {{date}}', { date })
  const share = beforeCents > 0 ? Math.round((Math.abs(diff) * 100) / beforeCents) : null
  const amount = percent && share !== null && share <= 100 && share > 0 ? `${share}%` : formatCents(Math.abs(diff))
  return diff > 0 ? t('{{amount}} more than on {{date}}', { amount, date }) : t('{{amount}} less than on {{date}}', { amount, date })
}

/** What each category of expense summed in a month. */
function expensesByCategory(entries: readonly Entry[]): Map<ExpenseCategory, number> {
  const totals = new Map<ExpenseCategory, number>()
  for (const entry of entries) {
    if (entry.voided || entry.kind !== 'Expense') continue
    totals.set(entry.category as ExpenseCategory, (totals.get(entry.category as ExpenseCategory) ?? 0) + entry.amountCents)
  }
  return totals
}

/**
 * Six questions about the current month, always in the same order, answered from the numbers of the system; nothing
 * here is written by an AI. A question without data, or about what the reader may not see, is left out.
 */
export function monthSummary(sources: MonthSources): SummaryAnswer[] {
  const answers: SummaryAnswer[] = []
  const lastDayBefore = new Date(Date.parse(`${sources.month}-01T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10)

  const { balance, flow } = sources
  if (balance) {
    answers.push({
      key: 'cash', to: '/accounts/panel', question: t('How is the cash?'),
      answer: balance.beforeCents === null ? `${formatCents(balance.cents)}.` : `${formatCents(balance.cents)}, ${sinceLabel(balance.cents, balance.beforeCents, lastDayBefore)}.`,
      detail: flow && t('{{income}} came in and {{expense}} went out up to {{date}}.', { income: formatCents(flow.incomeCents), expense: formatCents(flow.expenseCents), date: shortDate(balance.day) }),
    })
  }

  if (sources.late) {
    const { cents, feesCents } = sources.late
    answers.push({
      key: 'late', to: '/accounts/panel', question: t('How much is still to be received?'), answer: `${formatCents(cents)}.`,
      detail: feesCents > 0 ? t('It equals {{percent}}% of the fees received in the month.', { percent: Math.round((cents * 100) / feesCents) }) : undefined,
    })
  }

  const [older, newer] = sources.closed ?? []
  if (older && newer) {
    const [before, after] = [expensesByCategory(older.entries), expensesByCategory(newer.entries)]
    const rises = [...after].map(([category, cents]) => ({ category, cents, was: before.get(category) ?? 0 })).filter((rise) => rise.cents > rise.was)
    const top = rises.sort((a, b) => (b.cents - b.was) - (a.cents - a.was))[0]
    if (top) {
      answers.push({
        key: 'costs', to: '/accounts', question: t('What got more expensive?'),
        answer: t('{{category}}, {{amount}} more in {{month}}.', { category: entryCategoryLabel(top.category), amount: formatCents(top.cents - top.was), month: monthWord(newer.month) }),
        detail: t('It went from {{before}} in {{month}} to {{after}}.', { before: formatCents(top.was), month: monthWord(older.month), after: formatCents(top.cents) }),
      })
    }
  }

  const chat = sources.conversations
  const asks = chat?.asks ?? 0
  if (chat && asks > 0) {
    const counts = { answered: chat.answered, asks }
    answers.push({
      key: 'assistant', to: '/conversations', question: t('Is the assistant coping?'),
      answer: Math.round((chat.answered * 100) / asks) >= copes ? t('Yes, {{answered}} of {{asks}} asks without the team.', counts) : t('{{answered}} of {{asks}} asks without the team.', counts),
      detail: t('Became a request: {{opened}}. Without an answer: {{none}}.', { opened: chat.requestsOpened, none: chat.noAnswer }),
    })
  }

  const tickets = sources.tickets
  const judged = tickets ? tickets.onTime + tickets.late + tickets.overdue : 0
  if (tickets && judged > 0) {
    answers.push({
      key: 'deadline', to: '/commitments?tab=contract', question: t('Does the team answer in time?'),
      answer: tickets.onTime === judged ? t('Yes, every answer of {{month}}.', { month: monthWord(sources.month) }) : t('{{onTime}} of {{count}} answers within the deadline.', { onTime: tickets.onTime, count: judged }),
      detail: t('The agreed time is {{hours}} business hours.', { hours: tickets.targetHours }),
    })
  }

  const leading = (overview?: TicketOverview) => (overview ? [...overview.byCategory].sort((a, b) => b.count - a.count)[0] : undefined)
  const top = leading(sources.overview)
  if (sources.overview && top) {
    const was = leading(sources.overviewBefore)
    answers.push({
      key: 'subjects', to: '/tickets', question: t('What do residents talk about most?'),
      answer: t('{{subject}}, with {{count}} of the {{total}} requests.', { subject: categoryLabel(top.category), count: top.count, total: sources.overview.opened }),
      detail: was && was.category !== top.category ? t('In {{month}}, the subject was {{subject}}.', { month: monthWord(lastDayBefore.slice(0, 7)), subject: categoryLabel(was.category).toLocaleLowerCase(i18n.language) }) : undefined,
    })
  }

  return answers
}
