import type { Completion, Obligation } from '../api/types'
import { todayISO } from './dates'

/**
 * How one time a deadline is met stands: done with its report, done and still missing the report, past its date, the
 * next one to do, or only planned for after the next.
 */
export type SlotState = 'done' | 'noProof' | 'overdue' | 'next' | 'planned'

/** One time a deadline is met, in the past or still to come: a square of the year, a line of the month. */
export interface Slot {
  /** The day it was done, or the day it is due. */
  date: string
  state: SlotState
  /** The record, when it was done. */
  completion: Completion | null
}

/** A slot with the deadline it belongs to, as the list of a month shows it. */
export interface DeadlineSlot extends Slot {
  obligation: Obligation
}

const pad = (n: number): string => String(n).padStart(2, '0')

/** A day moved forward by a number of months; a day the month does not have becomes its last day (31/08 plus 6 months is 28/02). */
export function addMonths(iso: string, months: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  const index = y! * 12 + (m! - 1) + months
  const year = Math.floor(index / 12)
  const month = index % 12
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  return `${String(year).padStart(4, '0')}-${pad(month + 1)}-${pad(Math.min(d!, last))}`
}

/**
 * Every time a deadline is met, the oldest first: each record, then the date it is due and, for one that repeats,
 * the dates planned after it, up to the last day given.
 * @remarks A closed deadline has only its records, and one still to be dated has nothing to come. The planned dates
 * count from the current due date, so they keep its day of the month.
 */
export function slotsOf(obligation: Obligation, until: string): Slot[] {
  const done: Slot[] = obligation.completions.map((completion) => ({ date: completion.doneOn, state: completion.documentId ? 'done' : 'noProof', completion }))
  const ahead: Slot[] = []
  const due = obligation.dueDate
  if (due && obligation.state !== 'Closed') {
    ahead.push({ date: due, state: obligation.state === 'Overdue' ? 'overdue' : 'next', completion: null })
    if (obligation.recurrenceMonths > 0) {
      for (let n = 1, date = addMonths(due, obligation.recurrenceMonths); date <= until; n += 1, date = addMonths(due, obligation.recurrenceMonths * n))
        ahead.push({ date, state: 'planned', completion: null })
    }
  }
  return [...done.sort((a, b) => a.date.localeCompare(b.date)), ...ahead]
}

/** The last day the planned dates go to: the end of the second year after this one. */
export function horizon(today: string = todayISO()): string {
  return `${Number(today.slice(0, 4)) + 2}-12-31`
}

/** The slots of a deadline that fall in a year. */
export function slotsOfYear(obligation: Obligation, year: number, today: string = todayISO()): Slot[] {
  return slotsOf(obligation, horizon(today)).filter((slot) => slot.date.startsWith(`${year}-`))
}

/** The years the grid goes through: from the oldest record, or this year, to two years ahead. */
export function yearRange(obligations: Obligation[], today: string = todayISO()): { first: number; last: number } {
  const now = Number(today.slice(0, 4))
  const years = obligations.flatMap((o) => o.completions.map((c) => Number(c.doneOn.slice(0, 4))))
  return { first: Math.min(now, ...years), last: now + 2 }
}

/** The repetitions in the order the year shows them: the ones that come back most often first, the ones done once last. */
export const groupOrder = [1, 2, 3, 6, 12, 24, 36, 60, 0]

/** A deadline of the year with its slots in it. */
export interface YearRow {
  obligation: Obligation
  slots: Slot[]
}

/**
 * The deadlines a year shows, grouped by how often they repeat: every dated one still open, and a closed one only
 * when it has a record in the year. One still to be dated stays out: it is asked for above the grid.
 */
export function yearGroups(obligations: Obligation[], year: number, today: string = todayISO()): { months: number; rows: YearRow[] }[] {
  const rows = obligations
    .map((obligation) => ({ obligation, slots: slotsOfYear(obligation, year, today) }))
    .filter(({ obligation, slots }) => slots.length > 0 || (obligation.state !== 'Closed' && obligation.dueDate !== null))
  return groupOrder
    .map((months) => ({ months, rows: rows.filter((row) => row.obligation.recurrenceMonths === months) }))
    .filter((group) => group.rows.length > 0)
}

/** How many records of a year have their report, out of how many records the year has. */
export function proofCount(obligations: Obligation[], year: number): { withProof: number; total: number } {
  const records = obligations.flatMap((o) => o.completions).filter((c) => c.doneOn.startsWith(`${year}-`))
  return { withProof: records.filter((c) => c.documentId).length, total: records.length }
}

/** The deadlines of a month as a phone lists them. */
export interface MonthGroups {
  /** Everything past its date, whatever the month; only the current month shows it. */
  overdue: DeadlineSlot[]
  /** What is due in the month and not done. */
  todo: DeadlineSlot[]
  /** Records of the year, outside the month, still missing the report; only the current month shows them. */
  missingProof: DeadlineSlot[]
  /** What was done in the month. */
  done: DeadlineSlot[]
}

/**
 * The slots of a month (yyyy-mm) in the four groups of the phone, each by date.
 * @remarks In the current month what is overdue comes first, from any month, and so do the records of the year that
 * miss the report. Another month shows only what is its own.
 */
export function monthGroups(obligations: Obligation[], month: string, today: string = todayISO()): MonthGroups {
  const current = month === today.slice(0, 7)
  const year = month.slice(0, 4)
  const all: DeadlineSlot[] = obligations
    .flatMap((obligation) => slotsOf(obligation, horizon(today)).map((slot) => ({ ...slot, obligation })))
    .sort((a, b) => a.date.localeCompare(b.date))
  const inMonth = all.filter((slot) => slot.date.startsWith(month))
  return {
    overdue: current ? all.filter((slot) => slot.state === 'overdue') : [],
    todo: inMonth.filter((slot) => slot.state === 'next' || slot.state === 'planned' || (!current && slot.state === 'overdue')),
    missingProof: current ? all.filter((slot) => slot.state === 'noProof' && slot.date.startsWith(year) && !slot.date.startsWith(month)) : [],
    done: inMonth.filter((slot) => slot.completion !== null),
  }
}

/**
 * The due date a deadline gets when it is recorded as done on a day, or null for one that happens once and is closed.
 * @remarks The API counts from the day it was done.
 */
export function nextDueDate(recurrenceMonths: number, doneOn: string): string | null {
  return recurrenceMonths > 0 && /^\d{4}-\d{2}-\d{2}$/.test(doneOn) ? addMonths(doneOn, recurrenceMonths) : null
}

/** A day moved back by a number of days. */
export function minusDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y!, m! - 1, d! - days)).toISOString().slice(0, 10)
}

/** The day the team is told by e-mail that a deadline is coming, or null for one closed or still to be dated. */
export function reminderDate(obligation: Pick<Obligation, 'dueDate' | 'leadDays' | 'state'>): string | null {
  return obligation.dueDate && obligation.state !== 'Closed' ? minusDays(obligation.dueDate, obligation.leadDays) : null
}

/** The company of the latest record that has one, to start the next record with. */
export function lastCompany(obligation: Pick<Obligation, 'completions'>): string {
  return obligation.completions.find((c) => c.company)?.company ?? ''
}

/** How the team answers for a deadline without a date: it was done before, it never was, or it does not apply. */
export type DateAnswer = { mode: 'done' | 'never' | 'na'; value: string }

/**
 * What saving that answer does, said before it is saved.
 * @remarks An empty answer saves nothing and the deadline stays without a date. The last time is never after today.
 * A deadline done before is due again its repetition after that day, and one that happens once is closed.
 */
export type DateOutcome =
  | { kind: 'blank' }
  | { kind: 'future' }
  | { kind: 'closed' }
  | { kind: 'once' }
  | { kind: 'due'; date: string; past: boolean }

export function dateOutcome(recurrenceMonths: number, { mode, value }: DateAnswer, today: string): DateOutcome {
  const given = value.trim()
  if (!given) return { kind: 'blank' }
  if (mode === 'na') return { kind: 'closed' }
  if (mode === 'never') return { kind: 'due', date: given, past: given < today }
  if (given > today) return { kind: 'future' }
  const next = nextDueDate(recurrenceMonths, given)
  return next ? { kind: 'due', date: next, past: next < today } : { kind: 'once' }
}
