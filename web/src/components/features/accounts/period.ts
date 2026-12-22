import i18n, { t } from '../../../i18n'
import type { Statement } from '../../../api/types'
import { currentMonth, monthName, shiftMonth } from '../../../lib/dates'
import { totalsOf } from '../../../lib/money'

/** A choice of months: the ones the owner reads most, or the person's own range. */
export type Period = 'month' | 'previous' | 'three' | 'six' | 'year' | 'twelve' | 'custom'

/** Every period, so one written in an address can be checked before it is used. */
export const periods: readonly Period[] = ['month', 'previous', 'three', 'six', 'year', 'twelve', 'custom']

/** The longest range of months a person picks by hand, so a screen never asks for years of statements at once. */
export const longestRange = 24

/** The periods in the order a person reads them. */
export function periodOptions(): { value: Period; label: string }[] {
  return [
    { value: 'month', label: t('This month') },
    { value: 'previous', label: t('Last month') },
    { value: 'three', label: t('Last 3 months') },
    { value: 'six', label: t('Last 6 months') },
    { value: 'year', label: t('This year') },
    { value: 'twelve', label: t('Last 12 months') },
    { value: 'custom', label: t('Choose the months') },
  ]
}

/** The first and the last month of a period that is not chosen by hand, as YYYY-MM. */
export function presetRange(period: Exclude<Period, 'custom'>, now: string = currentMonth()): [string, string] {
  switch (period) {
    case 'month': return [now, now]
    case 'previous': return [shiftMonth(now, -1), shiftMonth(now, -1)]
    case 'three': return [shiftMonth(now, -2), now]
    case 'six': return [shiftMonth(now, -5), now]
    case 'year': return [`${now.slice(0, 4)}-01`, now]
    case 'twelve': return [shiftMonth(now, -11), now]
  }
}

/** Every month from the first to the last, both included, oldest first; the two ends may come in any order. */
export function monthsBetween(from: string, to: string): string[] {
  const [first, last] = from <= to ? [from, to] : [to, from]
  const months: string[] = []
  for (let month = first; month <= last && months.length < longestRange; month = shiftMonth(month, 1)) months.push(month)
  return months
}

/** The months a person picks from by hand, newest first. */
export function monthOptions(now: string = currentMonth()): { value: string; label: string }[] {
  return Array.from({ length: longestRange }, (_, i) => shiftMonth(now, -i)).map((month) => ({ value: month, label: monthName(month) }))
}

/** A month in a few letters, such as "dez/26" in pt-BR. */
export function shortMonth(month: string): string {
  const parts = new Intl.DateTimeFormat(i18n.language, { timeZone: 'UTC', month: 'short', year: '2-digit' }).formatToParts(new Date(`${month}-01T12:00:00Z`))
  const name = parts.find((p) => p.type === 'month')?.value.replace('.', '') ?? ''
  const year = parts.find((p) => p.type === 'year')?.value ?? ''
  return `${name}/${year}`
}

/** The money of a month in one account, or in all of them when the account is null. */
export type MonthMoney = { incomeCents: number; expenseCents: number; resultCents: number; expenses: number; withReceipt: number }

/**
 * What came in and went out of a month. For all the accounts these are the sums of the server; for one account they are
 * worked out from its entries, with what the units of that account paid added to the income.
 */
export function moneyOf(statement: Statement, account: string | null): MonthMoney {
  if (account === null) {
    const { incomeCents, expenseCents, resultCents, expenses, withReceipt } = statement
    return { incomeCents, expenseCents, resultCents, expenses, withReceipt }
  }
  const entries = statement.entries.filter((entry) => entry.account === account)
  const totals = totalsOf(entries)
  const units = (statement.unitPayments ?? []).filter((sum) => sum.account === account).reduce((n, sum) => n + sum.cents, 0)
  const spent = entries.filter((entry) => entry.kind === 'Expense' && !entry.voided)
  return {
    incomeCents: totals.incomeCents + units, expenseCents: totals.expenseCents, resultCents: totals.resultCents + units,
    expenses: spent.length, withReceipt: spent.filter((entry) => entry.receiptFileId !== null).length,
  }
}
