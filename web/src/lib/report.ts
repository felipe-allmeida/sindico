import type { Contract, Obligations, Procurement, Statement, TicketSummary, VisitPeriod, Visits } from '../api/types'
import { todayISO } from './dates'
import { t } from '../i18n'

export type ReportState = 'kept' | 'broken' | 'none'
export type MeasuredKey = 'response' | 'visits' | 'receipts' | 'quotes' | 'obligations'

export interface Promise {
  /** A measured commitment, or `custom:` and the id of a written one. */
  key: MeasuredKey | `custom:${string}`
  text: string
}

export interface ReportRow extends Promise {
  /** What was promised to the building. */
  promise: string
  /** What happened, in one sentence. */
  result: string
  state: ReportState
}

/** The visit promise of a contract, in words. */
export function visitsPromise(contract: Pick<Contract, 'visitsCount' | 'visitsPeriod'>): string {
  if (contract.visitsPeriod === 'Month') return t('Make {{count}} visits to the building every month', { count: contract.visitsCount })
  return contract.visitsCount === 1 ? t('Visit the building every week') : t('Make {{count}} visits to the building every week', { count: contract.visitsCount })
}

/** The visit promise as the short title of a card. */
export function visitsTitle(count: number, period: VisitPeriod): string {
  if (period === 'Month') return t('{{count}} visits every month', { count })
  return count === 1 ? t('A visit every week') : t('{{count}} visits every week', { count })
}

/** What the contract of a building promises: the measured commitments in force, then the written ones. */
export function promises(contract: Contract): Promise[] {
  const measured: (Promise | false)[] = [
    contract.responseEnabled && { key: 'response', text: t('Answer every request within {{count}} business hours', { count: contract.responseHours }) },
    contract.visitsEnabled && { key: 'visits', text: visitsPromise(contract) },
    contract.receiptsEnabled && { key: 'receipts', text: t('Show the receipt of every expense') },
    contract.quotesEnabled && { key: 'quotes', text: t('Gather {{count}} quotes for every hiring', { count: contract.requiredQuotes }) },
    contract.obligationsEnabled && { key: 'obligations', text: t('Keep the obligations of the building up to date') },
  ]
  return [...measured.filter((p) => p !== false), ...contract.custom.map((c): Promise => ({ key: `custom:${c.id}`, text: c.text }))]
}

/** The hirings decided in a month of the Brasília calendar. */
export function decidedIn(procurements: Procurement[], month: string): Procurement[] {
  return procurements.filter((p) => p.decidedAt !== null && todayISO(new Date(p.decidedAt)).startsWith(month))
}

const stateOf = (failures: number, judged: number): ReportState => (judged === 0 ? 'none' : failures === 0 ? 'kept' : 'broken')

/**
 * One row for each promise of the contract, with what happened in the month.
 * A promise with nothing to measure is neither kept nor broken; a written one stands as the manager marked it.
 */
export function reportRows(data: {
  month: string; contract: Contract; summary: TicketSummary; obligations: Obligations
  /** Needed only when the contract promises visits; the site may have the visits turned off. */
  visits?: Visits
  /** Needed only when the contract promises receipts. */
  statement?: Statement
  /** Needed only when the contract promises quotes. */
  procurements?: Procurement[]
}): ReportRow[] {
  const { contract, summary, obligations } = data
  const visits = data.visits ?? { kept: 0, missed: 0, monthVisits: 0 }
  const statement = data.statement ?? { expenses: 0, withReceipt: 0 }
  const judged = summary.onTime + summary.late + summary.overdue
  const decided = decidedIn(data.procurements ?? [], data.month)
  const enough = decided.filter((p) => p.quotes.length >= contract.requiredQuotes).length
  const periods = visits.kept + visits.missed

  const measured: Record<MeasuredKey, () => Pick<ReportRow, 'result' | 'state'>> = {
    response: () => ({
      result: judged === 0 ? t('No request reached the deadline in this month.')
        : t('{{onTime}} of {{count}} requests answered on time.', { onTime: summary.onTime, count: judged }),
      state: stateOf(judged - summary.onTime, judged),
    }),
    visits: () => ({
      result: contract.visitsPeriod === 'Month'
        ? t('{{made}} of {{count}} visits made in the month.', { made: visits.monthVisits, count: contract.visitsCount })
        : periods === 0 ? t('No week has been judged yet.')
        : contract.visitsCount === 1 ? t('{{kept}} of {{count}} weeks with a visit.', { kept: visits.kept, count: periods })
        : t('{{kept}} of {{count}} weeks with the promised visits.', { kept: visits.kept, count: periods }),
      state: stateOf(visits.missed, periods),
    }),
    receipts: () => ({
      result: statement.expenses === 0 ? t('No expenses in this month.')
        : t('{{withReceipt}} of {{count}} expenses with a receipt.', { withReceipt: statement.withReceipt, count: statement.expenses }),
      state: stateOf(statement.expenses - statement.withReceipt, statement.expenses),
    }),
    quotes: () => ({
      result: decided.length === 0 ? t('No hiring was decided in this month.')
        : t('{{enough}} of {{count}} hirings decided with enough quotes.', { enough, count: decided.length }),
      state: stateOf(decided.length - enough, decided.length),
    }),
    obligations: () => ({
      result: obligations.open === 0 ? t('No obligations registered yet.')
        : obligations.overdue === 0 ? t('Nothing overdue among {{count}} obligations.', { count: obligations.open })
        : t('{{count}} obligations overdue.', { count: obligations.overdue }),
      state: stateOf(obligations.overdue, obligations.open),
    }),
  }
  const written = new Map(contract.custom.map((c) => [`custom:${c.id}`, c.kept]))

  return promises(contract).map((p) => {
    if (p.key in measured) return { ...p, promise: p.text, ...measured[p.key as MeasuredKey]() }
    const kept = written.get(p.key) ?? null
    return {
      ...p, promise: p.text,
      result: kept === null ? t('Not marked by the manager yet.') : kept ? t('Marked as kept by the manager.') : t('Marked as not kept by the manager.'),
      state: kept === null ? 'none' : kept ? 'kept' : 'broken',
    }
  })
}

const stateText: Record<ReportState, () => string> = {
  kept: () => t('Kept'), broken: () => t('Not kept'), none: () => t('Nothing to measure'),
}
export const reportStateLabel = (state: ReportState): string => stateText[state]()
export const reportTone = (state: ReportState): 'good' | 'bad' | 'off' => (state === 'kept' ? 'good' : state === 'broken' ? 'bad' : 'off')
