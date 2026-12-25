import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import type { Completion, Obligation } from '../api/types'
import { addMonths, dateOutcome, groupOrder, horizon, lastCompany, minusDays, monthGroups, nextDueDate, proofCount, reminderDate, slotsOf, slotsOfYear, yearGroups, yearRange } from './deadlines'

const today = '2026-12-23'

function record(doneOn: string, overrides: Partial<Completion> = {}): Completion {
  return { id: `c-${doneOn}`, doneOn, dueDate: doneOn, onTime: true, company: 'Elevadores Modelo', note: '', documentId: `d-${doneOn}`, fileName: 'laudo.pdf', recordedBy: null, ...overrides }
}

function deadline(overrides: Partial<Obligation> = {}): Obligation {
  return {
    id: 'o1', title: 'Manutenção dos elevadores', category: 'Maintenance', dueDate: '2026-12-28', recurrenceMonths: 1, leadDays: 3, notes: '', state: 'Ok',
    lastDoneOn: null, cancelReason: null, catalogKey: null, source: null, basis: null, completions: [], ...overrides,
  }
}

const dates = (slots: { date: string; state: string }[]) => slots.map((slot) => `${slot.date} ${slot.state}`)

describe('adding months to a day', () => {
  it('keeps the day, across the turn of the year', () => {
    expect(addMonths('2026-11-28', 1)).toBe('2026-12-28')
    expect(addMonths('2026-12-28', 1)).toBe('2027-01-28')
    expect(addMonths('2026-12-17', 12)).toBe('2027-12-17')
    expect(addMonths('2022-08-20', 60)).toBe('2027-08-20')
    expect(addMonths('2026-03-15', 0)).toBe('2026-03-15')
  })

  it('uses the last day of a month that does not have the day', () => {
    expect(addMonths('2026-08-31', 6)).toBe('2027-02-28')
    expect(addMonths('2027-08-31', 6)).toBe('2028-02-29')
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28')
    expect(addMonths('2026-01-31', 2)).toBe('2026-03-31')
    expect(addMonths('2026-01-31', 3)).toBe('2026-04-30')
    expect(addMonths('2026-10-31', 1)).toBe('2026-11-30')
  })

  const day = fc.date({ min: new Date('2000-01-01T00:00:00Z'), max: new Date('2090-12-31T00:00:00Z'), noInvalidDate: true }).map((d) => d.toISOString().slice(0, 10))

  it('for any day and any number of months, lands in the month that many months ahead, on the same day or the last one', () => {
    fc.assert(fc.property(day, fc.integer({ min: 0, max: 120 }), (start, months) => {
      const moved = addMonths(start, months)
      const index = (iso: string) => Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7))
      const lastOfMonth = new Date(Date.UTC(Number(moved.slice(0, 4)), Number(moved.slice(5, 7)), 0)).getUTCDate()
      const startDay = Number(start.slice(8))
      return index(moved) - index(start) === months && Number(moved.slice(8)) === Math.min(startDay, lastOfMonth) && !Number.isNaN(Date.parse(moved))
    }))
  })

  it('for any day, a later start never lands earlier', () => {
    fc.assert(fc.property(day, day, fc.integer({ min: 0, max: 60 }), (a, b, months) => {
      const [first, second] = a <= b ? [a, b] : [b, a]
      return addMonths(first!, months) <= addMonths(second!, months)
    }))
  })
})

describe('the slots of a deadline', () => {
  it('are its records, then the due date and the dates planned after it, each a period apart', () => {
    const o = deadline({ completions: [record('2026-11-28'), record('2026-09-28', { documentId: null, fileName: null }), record('2026-10-28')] })

    expect(dates(slotsOf(o, '2027-03-31'))).toEqual([
      '2026-09-28 noProof', '2026-10-28 done', '2026-11-28 done', '2026-12-28 next', '2027-01-28 planned', '2027-02-28 planned', '2027-03-28 planned',
    ])
    expect(slotsOf(o, '2027-03-31').map((slot) => slot.completion?.id ?? null)).toEqual(['c-2026-09-28', 'c-2026-10-28', 'c-2026-11-28', null, null, null, null])
  })

  it('count the planned dates from the due date, so a day at the end of the month comes back', () => {
    const o = deadline({ dueDate: '2026-08-31', recurrenceMonths: 6, state: 'Overdue' })
    expect(dates(slotsOf(o, '2028-02-29'))).toEqual(['2026-08-31 overdue', '2027-02-28 planned', '2027-08-31 planned', '2028-02-29 planned'])
    expect(dates(slotsOf(deadline({ dueDate: '2026-01-31' }), '2026-04-30'))).toEqual(['2026-01-31 next', '2026-02-28 planned', '2026-03-31 planned', '2026-04-30 planned'])
  })

  it('stop at the last day asked, which may be a planned date itself', () => {
    expect(dates(slotsOf(deadline(), '2027-01-28'))).toEqual(['2026-12-28 next', '2027-01-28 planned'])
    expect(dates(slotsOf(deadline(), '2027-01-27'))).toEqual(['2026-12-28 next'])
  })

  it('mark the due date as overdue only when the deadline is', () => {
    expect(dates(slotsOf(deadline({ state: 'DueSoon' }), '2026-12-31'))).toEqual(['2026-12-28 next'])
    expect(dates(slotsOf(deadline({ dueDate: '2026-12-17', state: 'Overdue', recurrenceMonths: 12 }), '2026-12-31'))).toEqual(['2026-12-17 overdue'])
  })

  it('of a deadline done once have no planned date; closed or still to be dated, nothing to come', () => {
    expect(dates(slotsOf(deadline({ recurrenceMonths: 0, dueDate: '2026-05-30' }), '2028-12-31'))).toEqual(['2026-05-30 next'])
    expect(dates(slotsOf(deadline({ recurrenceMonths: 0, dueDate: '2026-05-30', state: 'Closed', completions: [record('2026-05-14')] }), '2028-12-31'))).toEqual(['2026-05-14 done'])
    expect(slotsOf(deadline({ dueDate: null, state: 'Pending' }), '2028-12-31')).toEqual([])
  })

  it('go two years past this one', () => {
    expect(horizon(today)).toBe('2028-12-31')
    expect(horizon('2027-01-01')).toBe('2029-12-31')
    expect(slotsOf(deadline({ recurrenceMonths: 12, dueDate: '2026-12-28' }), horizon(today)).map((slot) => slot.date)).toEqual(['2026-12-28', '2027-12-28', '2028-12-28'])
  })

  it('of a year are the ones dated in it', () => {
    const o = deadline({ completions: [record('2025-12-28'), record('2026-01-28')] })
    expect(dates(slotsOfYear(o, 2026, today))).toEqual(['2026-01-28 done', '2026-12-28 next'])
    expect(dates(slotsOfYear(o, 2025, today))).toEqual(['2025-12-28 done'])
    expect(slotsOfYear(o, 2027, today)).toHaveLength(12)
    expect(slotsOfYear(o, 2029, today)).toEqual([])
  })
})

describe('the year', () => {
  const lifts = deadline({ completions: [record('2026-11-28'), record('2026-09-28', { documentId: null })] })
  const extinguishers = deadline({ id: 'o2', title: 'Recarga dos extintores', recurrenceMonths: 12, dueDate: '2026-12-17', state: 'Overdue', completions: [record('2025-12-17')] })
  const permit = deadline({ id: 'o3', title: 'Alvará dos bombeiros', recurrenceMonths: 60, dueDate: '2027-08-20', completions: [record('2022-08-20')] })
  const facade = deadline({ id: 'o4', title: 'Laudo da fachada', recurrenceMonths: 0, dueDate: '2026-05-30', state: 'Closed', completions: [record('2026-05-14')] })
  const cancelled = deadline({ id: 'o5', title: 'Gerador', recurrenceMonths: 6, dueDate: '2026-03-01', state: 'Closed', cancelReason: 'Vendido' })
  const hoses = deadline({ id: 'o6', title: 'Mangueiras', recurrenceMonths: 12, dueDate: null, state: 'Pending' })
  const all = [facade, permit, extinguishers, lifts, cancelled, hoses]

  it('groups the deadlines by how often they repeat, the most frequent first and the one-off last', () => {
    expect(groupOrder).toEqual([1, 2, 3, 6, 12, 24, 36, 60, 0])
    expect(yearGroups(all, 2026, today).map((group) => [group.months, group.rows.map((row) => row.obligation.title)])).toEqual([
      [1, ['Manutenção dos elevadores']], [12, ['Recarga dos extintores']], [60, ['Alvará dos bombeiros']], [0, ['Laudo da fachada']],
    ])
  })

  it('keeps an open deadline with nothing in the year, and leaves out a closed one without a record in it and one still to be dated', () => {
    const groups = yearGroups(all, 2026, today)
    expect(groups.find((group) => group.months === 60)!.rows[0]!.slots).toEqual([])
    expect(groups.flatMap((group) => group.rows.map((row) => row.obligation.id))).not.toContain('o5')
    expect(groups.flatMap((group) => group.rows.map((row) => row.obligation.id))).not.toContain('o6')
    expect(yearGroups(all, 2025, today).flatMap((group) => group.rows.map((row) => row.obligation.id))).toEqual(['o1', 'o2', 'o3'])
    expect(yearGroups([facade], 2027, today)).toEqual([])
  })

  it('counts the records of the year that have the report', () => {
    expect(proofCount(all, 2026)).toEqual({ withProof: 2, total: 3 })
    expect(proofCount(all, 2025)).toEqual({ withProof: 1, total: 1 })
    expect(proofCount(all, 2024)).toEqual({ withProof: 0, total: 0 })
  })

  it('goes from the oldest record, or this year, to two years ahead', () => {
    expect(yearRange(all, today)).toEqual({ first: 2022, last: 2028 })
    expect(yearRange([hoses], today)).toEqual({ first: 2026, last: 2028 })
    expect(yearRange([deadline({ completions: [record('2027-01-02')] })], today)).toEqual({ first: 2026, last: 2028 })
  })
})

describe('the month of a phone', () => {
  const lifts = deadline({ completions: [record('2026-11-28'), record('2026-09-28', { documentId: null })] })
  const extinguishers = deadline({ id: 'o2', title: 'Recarga dos extintores', recurrenceMonths: 12, dueDate: '2026-11-17', state: 'Overdue', completions: [record('2025-12-17', { documentId: null })] })
  const tank = deadline({ id: 'o3', title: 'Limpeza da caixa d’água', recurrenceMonths: 6, dueDate: '2027-01-08', completions: [record('2026-12-08', { documentId: null }), record('2026-01-08', { documentId: null })] })
  const all = [lifts, extinguishers, tank]
  const titles = (slots: { date: string; obligation: Obligation }[]) => slots.map((slot) => `${slot.date} ${slot.obligation.id}`)

  it('in the current month shows what is overdue from any month, what is to do, the records of the year without the report and what was done', () => {
    const groups = monthGroups(all, '2026-12', today)

    expect(titles(groups.overdue)).toEqual(['2026-11-17 o2'])
    expect(titles(groups.todo)).toEqual(['2026-12-28 o1'])
    expect(titles(groups.missingProof)).toEqual(['2026-01-08 o3', '2026-09-28 o1'])
    expect(titles(groups.done)).toEqual(['2026-12-08 o3'])
    expect(groups.done[0]!.state).toBe('noProof')
  })

  it('in another month shows only what is its own, an overdue date among what is to do', () => {
    const november = monthGroups(all, '2026-11', today)
    expect([november.overdue, november.missingProof]).toEqual([[], []])
    expect(titles(november.todo)).toEqual(['2026-11-17 o2'])
    expect(titles(november.done)).toEqual(['2026-11-28 o1'])

    const january = monthGroups(all, '2027-01', today)
    expect(titles(january.todo)).toEqual(['2027-01-08 o3', '2027-01-28 o1'])
    expect(january.todo.map((slot) => slot.state)).toEqual(['next', 'planned'])
    expect(january.done).toEqual([])
  })

  it('for any month, never shows the same date of a deadline in two groups', () => {
    fc.assert(fc.property(fc.integer({ min: 2025, max: 2028 }), fc.integer({ min: 1, max: 12 }), (year, month) => {
      const groups = monthGroups(all, `${year}-${String(month).padStart(2, '0')}`, today)
      const keys = [...groups.overdue, ...groups.todo, ...groups.missingProof, ...groups.done].map((slot) => `${slot.obligation.id} ${slot.completion?.id ?? slot.date}`)
      return new Set(keys).size === keys.length
    }))
  })
})

describe('what a record changes', () => {
  it('the next due date counts the repetition from the day it was done, to the last day of a shorter month', () => {
    expect(nextDueDate(1, '2026-12-23')).toBe('2027-01-23')
    expect(nextDueDate(6, '2026-08-31')).toBe('2027-02-28')
    expect(nextDueDate(60, '2026-12-23')).toBe('2031-12-23')
  })

  it('a deadline done once has no next due date, and neither has a day not yet written', () => {
    expect(nextDueDate(0, '2026-12-23')).toBeNull()
    expect(nextDueDate(12, '')).toBeNull()
    expect(nextDueDate(12, '2026-12')).toBeNull()
    expect(nextDueDate(12, 'x2026-12-23')).toBeNull()
    expect(nextDueDate(12, '2026-12-23x')).toBeNull()
  })

  it('the e-mail goes the days of notice before the due date, unless the deadline is closed or has no date', () => {
    expect(reminderDate({ dueDate: '2026-12-17', leadDays: 30, state: 'Overdue' })).toBe('2026-11-17')
    expect(reminderDate({ dueDate: '2027-01-02', leadDays: 3, state: 'Ok' })).toBe('2026-12-30')
    expect(reminderDate({ dueDate: '2027-03-01', leadDays: 0, state: 'Ok' })).toBe('2027-03-01')
    expect(reminderDate({ dueDate: '2026-12-17', leadDays: 30, state: 'Closed' })).toBeNull()
    expect(reminderDate({ dueDate: null, leadDays: 30, state: 'Pending' })).toBeNull()
    expect(minusDays('2026-03-01', 1)).toBe('2026-02-28')
    expect(minusDays('2026-12-23', 0)).toBe('2026-12-23')
  })

  it('the company of the latest record that has one starts the next record', () => {
    expect(lastCompany({ completions: [record('2026-11-28', { company: null }), record('2026-10-28', { company: 'Elevadores Modelo' }), record('2026-09-28', { company: 'Outra' })] })).toBe('Elevadores Modelo')
    expect(lastCompany({ completions: [record('2026-11-28', { company: null })] })).toBe('')
    expect(lastCompany({ completions: [] })).toBe('')
  })
})

describe('what saving the answer about a deadline without a date does', () => {
  const day = fc.date({ min: new Date('2000-01-01T00:00:00Z'), max: new Date('2090-12-31T00:00:00Z'), noInvalidDate: true }).map((d) => d.toISOString().slice(0, 10))

  it('an empty answer saves nothing, whatever was chosen', () => {
    for (const mode of ['done', 'never', 'na'] as const) expect(dateOutcome(12, { mode, value: '  ' }, today)).toEqual({ kind: 'blank' })
  })

  it('a deadline done before is due its repetition after that day, at the end of the month when the day does not exist', () => {
    expect(dateOutcome(6, { mode: 'done', value: '2026-08-31' }, today)).toEqual({ kind: 'due', date: '2027-02-28', past: false })
    expect(dateOutcome(12, { mode: 'done', value: '2025-08-31' }, today)).toEqual({ kind: 'due', date: '2026-08-31', past: true })
    expect(dateOutcome(12, { mode: 'done', value: today }, today)).toEqual({ kind: 'due', date: '2027-12-23', past: false })
  })

  it('a deadline that happens once is closed by its last time, and one that does not apply by its reason', () => {
    expect(dateOutcome(0, { mode: 'done', value: '2026-12-01' }, today)).toEqual({ kind: 'once' })
    expect(dateOutcome(12, { mode: 'na', value: 'Não há gerador.' }, today)).toEqual({ kind: 'closed' })
  })

  it('one never done is due on the day given, said as past when it is before today', () => {
    expect(dateOutcome(12, { mode: 'never', value: '2027-04-30' }, today)).toEqual({ kind: 'due', date: '2027-04-30', past: false })
    expect(dateOutcome(12, { mode: 'never', value: '2026-12-22' }, today)).toEqual({ kind: 'due', date: '2026-12-22', past: true })
    expect(dateOutcome(12, { mode: 'never', value: today }, today)).toEqual({ kind: 'due', date: today, past: false })
  })

  it('for any day and repetition, a last time after today is refused and any other gives a due date after it', () => {
    fc.assert(fc.property(day, day, fc.integer({ min: 1, max: 60 }), (doneOn, now, months) => {
      const outcome = dateOutcome(months, { mode: 'done', value: doneOn }, now)
      if (doneOn > now) return outcome.kind === 'future'
      return outcome.kind === 'due' && outcome.date > doneOn && outcome.past === (outcome.date < now)
    }))
  })
})
