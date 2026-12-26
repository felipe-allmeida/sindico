import i18n, { t } from '../../../i18n'
import type { DayRange } from '../../../api/types'
import { daysBetween, todayISO } from '../../../lib/dates'

/** The ready periods of the home screen, in the order a person reads them; the first is the one the address leaves out. */
export const homePeriods = ['month', '30d', 'previous', '3m', 'year'] as const
export type HomePeriod = (typeof homePeriods)[number]

const day = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10)
const parts = (iso: string) => iso.split('-').map(Number) as [number, number, number]

/** The day a number of days after another, both as YYYY-MM-DD. */
export function shiftDay(iso: string, days: number): string {
  const [y, m, d] = parts(iso)
  return day(y, m - 1, d + days)
}

/** The last day of the month a number of months after the month of a day. */
export function monthEnd(iso: string, monthsAhead = 0): string {
  const [y, m] = parts(iso)
  return day(y, m + monthsAhead, 0)
}

/** The days a ready period covers, the last one never after today. */
export function presetDays(period: HomePeriod, today: string = todayISO()): DayRange {
  const [y, m, d] = parts(today)
  switch (period) {
    case 'month': return { from: day(y, m - 1, 1), to: today }
    case '30d': return { from: shiftDay(today, -29), to: today }
    case 'previous': return { from: day(y, m - 2, 1), to: day(y, m - 1, 0) }
    case '3m': return { from: shiftDay(day(y, m - 4, d), 1), to: today }
    case 'year': return { from: shiftDay(day(y - 1, m - 1, d), 1), to: today }
  }
}

/**
 * The days set by hand, as the API takes them: nothing after today and at most one year, counted back from the last day.
 * The screen shows the days it used, so a person who asked for more sees what was counted.
 */
export function customDays(range: DayRange, today: string = todayISO()): DayRange {
  const to = range.to > today ? today : range.to
  const from = range.from > to ? to : range.from
  const [y, m, d] = parts(to)
  const earliest = shiftDay(day(y - 1, m - 1, d), 1)
  return { from: from < earliest ? earliest : from, to }
}

/** The days of a period in words, such as "1 a 23 de dezembro de 2026" in pt-BR. */
export function daysLabel(range: DayRange): string {
  const format = new Intl.DateTimeFormat(i18n.language, { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' })
  const at = (iso: string) => new Date(`${iso}T00:00:00Z`)
  if (range.from === range.to) return format.format(at(range.to))
  const [first, last] = format.formatRange(at(range.from), at(range.to)).split(/\s[–-]\s/)
  return last === undefined ? first! : t('{{from}} to {{to}}', { from: first, to: last })
}

/** The ready periods with the days each one covers, as the filter of the period lists them. */
export function periodOptions(today: string = todayISO()): { value: HomePeriod; label: string; detail: string }[] {
  const names: Record<HomePeriod, string> = {
    month: t('Current month'), '30d': t('30 days'), previous: t('Previous month'), '3m': t('3 months'), year: t('Year'),
  }
  return homePeriods.map((value) => ({ value, label: names[value], detail: daysLabel(presetDays(value, today)) }))
}

/** How many days a period has, both ends counted. */
export const daysIn = (range: DayRange): number => daysBetween(range.from, range.to) + 1

/** A period this long is drawn month by month; a shorter one, day by day. */
export const byMonth = (range: DayRange): boolean => daysIn(range) > 120
