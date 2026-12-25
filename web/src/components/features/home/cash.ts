import type { AccountPosition, DayRange, Entry } from '../../../api/types'
import { daysBetween } from '../../../lib/dates'
import { byMonth, monthEnd, shiftDay } from './period'

/** What came in and went out, in cents. */
export interface Flow {
  incomeCents: number
  expenseCents: number
}

/** One point of the line of the cash: the day, and the balance the statements tell or the one expected. */
export interface CashPoint {
  day: string
  /** The balance told by the statements and the entries, up to the day of the last statement. */
  balanceCents: number | null
  /** The balance expected from the last statement on. */
  projectedCents: number | null
}

export interface CashLine {
  points: CashPoint[]
  /** The day of the last statement, where the line of what is known ends. */
  statementDay: string
  /** The day of the points where today falls, when the period reaches today. */
  today: string | null
  monthly: boolean
}

export interface CashSources {
  /** Where each account stands, as the panel of the accounts tells. */
  positions: readonly AccountPosition[]
  /** Every entry from the first day of the period, or from the oldest statement when it is older, up to today. */
  entries: readonly Entry[]
  range: DayRange
  today: string
  /** The mean of what came in and went out in the last three closed months; nothing with fewer than three. */
  average: Flow | null
  /** What already came in and went out in the current month. */
  monthSoFar: Flow | null
  /** How many months after the current one the projection goes. */
  monthsAhead: number
}

/** The first day the entries have to cover for the balance of each day of a period to be told. */
export function ledgerStart(positions: readonly AccountPosition[], range: DayRange): string {
  return [range.from, ...positions.flatMap((p) => (p.balanceCents !== null && p.balanceOn ? [p.balanceOn] : []))].sort()[0]!
}

/** The mean of the months given, or nothing when one of the three is missing or empty. */
export function averageFlow(months: readonly (Flow | undefined)[]): Flow | null {
  if (months.length < 3 || months.some((month) => !month || month.incomeCents + month.expenseCents === 0)) return null
  const sum = (pick: (flow: Flow) => number) => Math.round(months.reduce((total, month) => total + pick(month!), 0) / months.length)
  return { incomeCents: sum((flow) => flow.incomeCents), expenseCents: sum((flow) => flow.expenseCents) }
}

type Informed = AccountPosition & { balanceCents: number; balanceOn: string }
const informedOf = (positions: readonly AccountPosition[]) => positions.filter((p): p is Informed => p.balanceCents !== null && p.balanceOn !== null)

/**
 * The balance of all the accounts at the end of a day: the last balance a statement told for each account, plus the
 * entries dated after it up to the day, or less the ones dated after the day up to it. Nothing when no statement told
 * a balance. The entries have to reach from the day to the statements, see `ledgerStart`.
 */
export function balanceAt(positions: readonly AccountPosition[], entries: readonly Entry[], at: string): number | null {
  const informed = informedOf(positions)
  if (informed.length === 0) return null
  const signed = (entry: Entry) => (entry.kind === 'Income' ? entry.amountCents : -entry.amountCents)
  const sum = (list: readonly Entry[]) => list.reduce((total, entry) => total + signed(entry), 0)
  return informed.reduce((total, position) => {
    const mine = entries.filter((entry) => !entry.voided && entry.account === position.account)
    return total + position.balanceCents
      + sum(mine.filter((entry) => entry.date > position.balanceOn && entry.date <= at))
      - sum(mine.filter((entry) => entry.date > at && entry.date <= position.balanceOn))
  }, 0)
}

/** The day of the last statement that told a balance. */
export function statementDayOf(positions: readonly AccountPosition[]): string | null {
  return informedOf(positions).map((p) => p.balanceOn).sort().pop() ?? null
}

/** A number summed over the accounts that informed it, or nothing when none did. */
export function sumOf(values: readonly (number | null)[]): number | null {
  const informed = values.filter((value): value is number => value !== null)
  return informed.length === 0 ? null : informed.reduce((sum, value) => sum + value, 0)
}

/**
 * The balance of the building along a period. It starts from the last balance a statement told, for each account, and
 * adds or takes away the entries by their date. What is known ends on the day of the last statement; from there to the
 * end of the month it is a projection: the mean of the last three closed months, less what already came in and went
 * out in this one. A period that already ended has no projection. Nothing comes back when no statement told a balance,
 * or when none reaches the period.
 */
export function cashLine({ positions, entries, range, today, average, monthSoFar, monthsAhead }: CashSources): CashLine | null {
  const statementDay = statementDayOf(positions)
  if (statementDay === null || statementDay < range.from) return null

  const balanceOn = (at: string) => balanceAt(positions, entries, at)!

  const reachesToday = range.to === today
  const known = statementDay < range.to ? statementDay : range.to
  const projects = reachesToday && average !== null && monthSoFar !== null
  // The projection passes through the end of each month: this one closes at the mean, the next ones move by it.
  const anchors: [string, number][] = [[known, balanceOn(known)]]
  if (projects) {
    const closing = balanceOn(today) + Math.max(0, average.incomeCents - monthSoFar.incomeCents) - Math.max(0, average.expenseCents - monthSoFar.expenseCents)
    for (let ahead = 0; ahead <= monthsAhead; ahead += 1) {
      const end = monthEnd(today, ahead)
      if (end > known) anchors.push([end, closing + ahead * (average.incomeCents - average.expenseCents)])
    }
  }
  const last = anchors[anchors.length - 1]![0]
  const projectedOn = (at: string): number | null => {
    if (anchors.length < 2 || at < known) return null
    const next = anchors.findIndex(([end]) => end >= at)
    if (next <= 0) return anchors[0]![1]
    const [[from, start], [to, end]] = [anchors[next - 1]!, anchors[next]!]
    return Math.round(start + ((end - start) * daysBetween(from, at)) / daysBetween(from, to))
  }

  const monthly = byMonth(range)
  const days: string[] = []
  if (monthly) {
    // One point for each month, at its last day; the month of the last statement stops on the day of the statement.
    for (let end = monthEnd(range.from); ; end = monthEnd(shiftDay(end, 1))) {
      const at = end > known && end.slice(0, 7) === known.slice(0, 7) ? known : end > last ? last : end
      if (days[days.length - 1] !== at) days.push(at)
      if (end >= last) break
    }
  } else {
    for (let at = range.from; at <= last; at = shiftDay(at, 1)) days.push(at)
  }

  const points = days.map((at) => ({ day: at, balanceCents: at <= known ? balanceOn(at) : null, projectedCents: projectedOn(at) }))
  const todayPoint = !reachesToday ? null : monthly ? days.find((at) => at.slice(0, 7) === today.slice(0, 7) && at >= known) ?? null : days.includes(today) ? today : null
  return { points, statementDay, today: todayPoint, monthly }
}
