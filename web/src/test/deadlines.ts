import { vi } from 'vitest'
import type { Completion, Obligation, Obligations } from '../api/types'

/** The day the tests of the deadlines run on, in Brasília. */
export const today = '2026-12-23'

/** Stops the calendar on the day of the tests; timers keep running, so the screens and the typing work as usual. */
export function freezeToday() {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${today}T15:00:00Z`) })
}

export function record(doneOn: string, overrides: Partial<Completion> = {}): Completion {
  return { id: `c-${doneOn}`, doneOn, dueDate: doneOn, onTime: true, company: 'Elevadores Modelo', note: '', documentId: `d-${doneOn}`, fileName: `laudo-${doneOn.slice(0, 7)}.pdf`, recordedBy: 'Paula Teixeira', ...overrides }
}

/** A record that was left without its report. */
export const bare = (doneOn: string, overrides: Partial<Completion> = {}): Completion => record(doneOn, { documentId: null, fileName: null, ...overrides })

export function deadline(overrides: Partial<Obligation> = {}): Obligation {
  return {
    id: 'o1', title: 'Manutenção dos elevadores', category: 'Maintenance', dueDate: '2026-12-28', recurrenceMonths: 1, leadDays: 3, notes: '', state: 'DueSoon',
    lastDoneOn: null, cancelReason: null, catalogKey: null, source: null, basis: null, completions: [], ...overrides,
  }
}

export function deadlines(items: Obligation[]): Obligations {
  const count = (state: Obligation['state']) => items.filter((o) => o.state === state).length
  return { open: items.length - count('Closed'), overdue: count('Overdue'), dueSoon: count('DueSoon'), pending: count('Pending'), items }
}

/** The building of the drawing: a monthly deadline with a record missing the report, a yearly one overdue, and the rest. */
export const building = (): Obligation[] => [
  deadline({ notes: 'A empresa deixa o relatório da visita na portaria.', lastDoneOn: '2026-11-28', completions: [record('2026-11-28'), record('2026-10-28'), bare('2026-09-28', { note: 'Troca de cabo.' })] }),
  deadline({
    id: 'o2', title: 'Recarga dos extintores', recurrenceMonths: 12, leadDays: 30, dueDate: '2026-12-17', state: 'Overdue', catalogKey: 'extinguishers', source: 'Standard', basis: 'ABNT NBR 12962',
    notes: 'São 14 extintores.', lastDoneOn: '2025-12-17', completions: [record('2025-12-17', { company: 'Extintores Modelo', note: '14 extintores recarregados' }), bare('2024-12-20', { company: null, onTime: false, dueDate: '2024-12-17', recordedBy: null })],
  }),
  deadline({ id: 'o3', title: 'Limpeza da caixa d’água', recurrenceMonths: 6, leadDays: 30, dueDate: '2027-01-08', state: 'DueSoon', lastDoneOn: '2026-07-08', completions: [record('2026-07-08'), bare('2026-01-08')] }),
  deadline({ id: 'o4', title: 'Alvará dos bombeiros (APPCI)', category: 'License', recurrenceMonths: 60, leadDays: 60, dueDate: '2027-08-20', state: 'Ok', catalogKey: 'appci', source: 'Law', basis: 'Lei Complementar 14.376/2013, do RS', completions: [record('2022-08-20', { dueDate: null, onTime: null })] }),
  deadline({ id: 'o5', title: 'Laudo da fachada', category: 'Inspection', recurrenceMonths: 0, dueDate: '2026-05-30', state: 'Closed', lastDoneOn: '2026-05-14', completions: [record('2026-05-14')] }),
  deadline({ id: 'o6', title: 'Gerador', recurrenceMonths: 6, dueDate: '2026-03-01', state: 'Closed', cancelReason: 'Gerador vendido.' }),
  deadline({ id: 'p1', title: 'Inspeção das mangueiras de incêndio', category: 'Inspection', recurrenceMonths: 12, dueDate: null, state: 'Pending', catalogKey: 'hoses', source: 'Standard', basis: 'ABNT NBR 12779' }),
]
