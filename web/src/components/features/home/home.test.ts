import { describe, expect, it } from 'vitest'
import type { AccountPosition, Entry, Statement, Ticket } from '../../../api/types'
import { averageFlow, balanceAt, cashLine, ledgerStart } from './cash'
import { openAtEndOf, weekEnds } from './home'
import { pendingItems } from './pending'
import { customDays, daysLabel, presetDays } from './period'
import { monthSummary, sinceLabel } from './summary'
import { upcomingItems } from './upcoming'

describe('periods of the home screen', () => {
  it('covers the days of each ready period, never past today', () => {
    expect(presetDays('month', '2026-12-23')).toEqual({ from: '2026-12-01', to: '2026-12-23' })
    expect(presetDays('30d', '2026-12-23')).toEqual({ from: '2026-11-24', to: '2026-12-23' })
    expect(presetDays('previous', '2026-12-23')).toEqual({ from: '2026-11-01', to: '2026-11-30' })
    expect(presetDays('previous', '2026-01-10')).toEqual({ from: '2025-12-01', to: '2025-12-31' })
    expect(presetDays('3m', '2026-12-23')).toEqual({ from: '2026-09-24', to: '2026-12-23' })
    expect(presetDays('year', '2026-12-23')).toEqual({ from: '2025-12-24', to: '2026-12-23' })
  })

  it('keeps the days set by hand out of the future and within one year', () => {
    expect(customDays({ from: '2026-10-05', to: '2026-11-10' }, '2026-12-23')).toEqual({ from: '2026-10-05', to: '2026-11-10' })
    expect(customDays({ from: '2026-12-20', to: '2027-01-15' }, '2026-12-23')).toEqual({ from: '2026-12-20', to: '2026-12-23' })
    expect(customDays({ from: '2024-01-01', to: '2026-06-30' }, '2026-12-23')).toEqual({ from: '2025-07-01', to: '2026-06-30' })
  })

  it('writes the days in words', () => {
    expect(daysLabel({ from: '2026-12-01', to: '2026-12-23' })).toBe('1 a 23 de dezembro de 2026')
    expect(daysLabel({ from: '2026-12-23', to: '2026-12-23' })).toBe('23 de dezembro de 2026')
  })
})

describe('open requests at the end of each week', () => {
  const ticket = (openedAt: string, resolvedAt: string | null = null) => ({ openedAt, resolvedAt }) as Ticket

  it('ends the weeks on the last day of the period', () => {
    expect(weekEnds('2026-12-21', 3)).toEqual(['2026-12-07', '2026-12-14', '2026-12-21'])
    expect(weekEnds('2026-12-21')).toHaveLength(8)
  })

  it('counts who waited at the end of each week: the ones opened before the period too, never the ones resolved in the same week', () => {
    const counts = openAtEndOf([
      // Opened long before the first week and still waiting.
      ticket('2026-09-01T13:00:00Z'),
      // Opened before the first week and resolved in the second.
      ticket('2026-11-20T13:00:00Z', '2026-12-10T13:00:00Z'),
      // Opened and resolved within the second week: it never waited at the end of one.
      ticket('2026-12-08T13:00:00Z', '2026-12-11T13:00:00Z'),
      // Opened in the third week.
      ticket('2026-12-16T13:00:00Z'),
      // Resolved on the very last day of a week: it no longer waits at its end.
      ticket('2026-12-02T13:00:00Z', '2026-12-07T13:00:00Z'),
    ], ['2026-12-07', '2026-12-14', '2026-12-21'])

    expect(counts).toEqual([2, 1, 2])
  })
})

describe('cash of the building', () => {
  const position = (overrides: Partial<AccountPosition> = {}): AccountPosition =>
    ({ account: '', balanceCents: 100_000, balanceOn: '2026-12-18', reserveFundCents: null, eventsFundCents: null, delinquencyCents: null, ...overrides })
  const entry = (date: string, kind: Entry['kind'], amountCents: number, overrides: Partial<Entry> = {}): Entry =>
    ({ id: `${date}-${kind}-${amountCents}`, date, account: '', description: '', kind, category: kind === 'Income' ? 'Fees' : 'Maintenance', amountCents, supplier: null, receiptFileId: null, recordedAt: '', voided: false, voidReason: null, ...overrides })
  const entries = [entry('2026-12-05', 'Income', 30_000), entry('2026-12-10', 'Expense', 10_000), entry('2026-12-20', 'Expense', 5_000), entry('2026-12-10', 'Expense', 99_000, { voided: true })]

  it('tells the balance of a day from the last statement and the entries between the two', () => {
    expect(balanceAt([position()], entries, '2026-12-18')).toBe(100_000)
    expect(balanceAt([position()], entries, '2026-12-09')).toBe(110_000)
    expect(balanceAt([position()], entries, '2026-11-30')).toBe(80_000)
    expect(balanceAt([position()], entries, '2026-12-23')).toBe(95_000)
    expect(balanceAt([position({ balanceCents: null, balanceOn: null })], entries, '2026-12-09')).toBeNull()
  })

  it('sums the accounts, each from its own statement', () => {
    const parts = [position(), position({ account: 'Torre B', balanceCents: 50_000, balanceOn: '2026-12-08' })]
    const all = [...entries, entry('2026-12-12', 'Income', 7_000, { account: 'Torre B' })]
    expect(balanceAt(parts, all, '2026-12-09')).toBe(160_000)
    expect(balanceAt(parts, all, '2026-12-18')).toBe(157_000)
    expect(ledgerStart(parts, { from: '2026-12-10', to: '2026-12-23' })).toBe('2026-12-08')
  })

  it('draws what is known up to the statement and projects from there to the end of the month', () => {
    const line = cashLine({
      positions: [position()], entries, range: { from: '2026-12-01', to: '2026-12-23' }, today: '2026-12-23',
      average: { incomeCents: 50_000, expenseCents: 40_000 }, monthSoFar: { incomeCents: 30_000, expenseCents: 15_000 }, monthsAhead: 0,
    })!

    expect(line.statementDay).toBe('2026-12-18')
    expect(line.today).toBe('2026-12-23')
    expect(line.points).toHaveLength(31)
    expect(line.points[0]).toEqual({ day: '2026-12-01', balanceCents: 80_000, projectedCents: null })
    expect(line.points[17]).toEqual({ day: '2026-12-18', balanceCents: 100_000, projectedCents: 100_000 })
    expect(line.points[18]!.balanceCents).toBeNull()
    // The month closes at the balance of today plus what the mean still expects to come in, less what it expects to go out.
    expect(line.points[30]).toEqual({ day: '2026-12-31', balanceCents: null, projectedCents: 95_000 + 20_000 - 25_000 })
  })

  it('projects nothing for a period that ended, nor with fewer than three closed months', () => {
    const past = cashLine({ positions: [position()], entries, range: { from: '2026-12-01', to: '2026-12-15' }, today: '2026-12-23', average: { incomeCents: 1, expenseCents: 1 }, monthSoFar: { incomeCents: 0, expenseCents: 0 }, monthsAhead: 0 })!
    expect(past.today).toBeNull()
    expect(past.points).toHaveLength(15)
    expect(past.points.every((point) => point.projectedCents === null)).toBe(true)

    const month = (incomeCents: number, expenseCents: number) => ({ incomeCents, expenseCents }) as Statement
    expect(averageFlow([month(30, 30), month(60, 30), undefined])).toBeNull()
    expect(averageFlow([month(30, 30), month(60, 30), month(0, 0)])).toBeNull()
    expect(averageFlow([month(30, 30), month(60, 30), month(90, 60)])).toEqual({ incomeCents: 60, expenseCents: 40 })
  })

  it('has no line without a balance told, or when the last statement is older than the period', () => {
    const sources = { entries, today: '2026-12-23', average: null, monthSoFar: null, monthsAhead: 0 }
    expect(cashLine({ ...sources, positions: [position({ balanceCents: null })], range: { from: '2026-12-01', to: '2026-12-23' } })).toBeNull()
    expect(cashLine({ ...sources, positions: [position({ balanceOn: '2026-11-20' })], range: { from: '2026-12-01', to: '2026-12-23' } })).toBeNull()
  })

  it('draws a long period month by month and goes on for the months asked', () => {
    const line = cashLine({
      positions: [position()], entries, range: { from: '2025-12-24', to: '2026-12-23' }, today: '2026-12-23',
      average: { incomeCents: 50_000, expenseCents: 40_000 }, monthSoFar: { incomeCents: 60_000, expenseCents: 60_000 }, monthsAhead: 3,
    })!

    expect(line.monthly).toBe(true)
    expect(line.points.map((point) => point.day).slice(-5)).toEqual(['2026-11-30', '2026-12-18', '2027-01-31', '2027-02-28', '2027-03-31'])
    expect(line.today).toBe('2026-12-18')
    expect(line.points[line.points.length - 1]!.projectedCents).toBe(95_000 + 3 * 10_000)
  })
})

describe('how an amount moved', () => {
  it('tells it in percent, and in reais when it more than doubled or came from zero or less', () => {
    expect(sinceLabel(114_000, 100_000, '2026-11-30')).toBe('14% a mais que em 30/11')
    expect(sinceLabel(90_000, 100_000, '2026-11-30')).toBe('10% a menos que em 30/11')
    expect(sinceLabel(250_000, 100_000, '2026-11-30')).toMatch(/^R\$\s1\.500,00 a mais que em 30\/11$/)
    expect(sinceLabel(50_000, -10_000, '2026-11-30')).toMatch(/^R\$\s600,00 a mais que em 30\/11$/)
    expect(sinceLabel(50_000, 50_000, '2026-11-30')).toBe('igual a 30/11')
  })
})

describe('summary of the month', () => {
  const closed = (month: string, maintenance: number, cleaning: number) => ({
    month, entries: [
      { kind: 'Expense', category: 'Maintenance', amountCents: maintenance, voided: false },
      { kind: 'Expense', category: 'Cleaning', amountCents: cleaning, voided: false },
      { kind: 'Expense', category: 'Cleaning', amountCents: 900_000, voided: true },
      { kind: 'Income', category: 'Fees', amountCents: 5_000_000, voided: false },
    ],
  }) as Statement

  it('answers each question that has data, always in the same order', () => {
    const answers = monthSummary({
      month: '2026-12',
      balance: { cents: 6_985_000, beforeCents: 6_127_000, day: '2026-12-18' },
      flow: { incomeCents: 4_820_000, expenseCents: 3_975_000 },
      late: { cents: 320_000, feesCents: 4_500_000 },
      closed: [closed('2026-10', 630_000, 200_000), closed('2026-11', 820_000, 250_000)],
      conversations: { days: 23, people: 9, messages: 60, asks: 22, answered: 18, noAnswer: 1, requestsOpened: 3, unanswered: [] },
      tickets: { month: '2026-12', targetHours: 8, opened: 4, onTime: 3, late: 0, running: 1, overdue: 0, onTimePercent: 100 },
      overview: { days: 23, stalledDays: 3, stalled: 0, oldest: [], opened: 4, resolved: 1, averageResolutionHours: 5, byCategory: [{ category: 'Maintenance', count: 2 }, { category: 'Neighbors', count: 1 }] },
      overviewBefore: { days: 30, stalledDays: 3, stalled: 0, oldest: [], opened: 3, resolved: 3, averageResolutionHours: 5, byCategory: [{ category: 'Neighbors', count: 3 }] },
    })

    expect(answers.map((answer) => answer.key)).toEqual(['cash', 'late', 'costs', 'assistant', 'deadline', 'subjects'])
    const text = Object.fromEntries(answers.map((answer) => [answer.key, `${answer.answer} | ${answer.detail ?? ''}`.replace(/\s/g, ' ')]))
    expect(text.cash).toBe('R$ 69.850,00, 14% a mais que em 30/11. | R$ 48.200,00 entraram e R$ 39.750,00 saíram até 18/12.')
    expect(text.late).toBe('R$ 3.200,00. | Equivale a 7% das taxas recebidas no mês.')
    expect(text.costs).toBe('Manutenção, R$ 1.900,00 a mais em novembro. | Foi de R$ 6.300,00 em outubro para R$ 8.200,00.')
    expect(text.assistant).toBe('Sim, 18 de 22 pedidos sem a equipe. | Viraram chamado: 3. Sem resposta: 1.')
    expect(text.deadline).toBe('Sim, todas as respostas de dezembro. | O combinado são 8 horas úteis.')
    expect(text.subjects).toBe('Manutenção, com 2 dos 4 chamados. | Em novembro, o assunto era barulho e vizinhança.')
  })

  it('leaves out what has no data, and says "yes" about the assistant only from 70% on', () => {
    expect(monthSummary({ month: '2026-12' })).toEqual([])
    const [assistant] = monthSummary({ month: '2026-12', conversations: { days: 23, people: 9, messages: 60, asks: 10, answered: 6, noAnswer: 2, requestsOpened: 2, unanswered: [] } })
    expect(assistant!.answer).toBe('6 de 10 pedidos sem a equipe.')
    const [late] = monthSummary({ month: '2026-12', late: { cents: 320_000, feesCents: 0 } })
    expect(late!.detail).toBeUndefined()
    const [deadline] = monthSummary({ month: '2026-12', tickets: { month: '2026-12', targetHours: 8, opened: 4, onTime: 2, late: 1, running: 0, overdue: 1, onTimePercent: 50 } })
    expect(deadline!.answer).toBe('2 de 4 respostas no prazo.')
    expect(monthSummary({ month: '2026-12', closed: [closed('2026-10', 630_000, 200_000), closed('2026-11', 600_000, 200_000)] })).toEqual([])
  })
})

describe('what waits and what comes', () => {
  it('gives each thing to resolve the icon of the screen it opens and one line for all the questions', () => {
    const items = pendingItems({
      conversations: { days: 30, people: 3, messages: 9, answered: 0, noAnswer: 3, requestsOpened: 0, unanswered: [] },
      profileMissing: true, noUnits: true,
    })
    expect(items.map(({ to, title, detail, icon }) => ({ to, title, detail, icon }))).toEqual([
      { to: '/info', title: '3 perguntas sem resposta', detail: 'No WhatsApp', icon: 'Info' },
      { to: '/obligations/catalog', title: 'Conte o que o prédio tem', detail: 'Para responder', icon: 'Checklist' },
      { to: '/units', title: 'Comece pelas unidades', detail: 'Para cadastrar', icon: 'Building' },
    ])
  })

  it('shows at most five dates ahead and never a booking that is not approved', () => {
    const reservation = (id: string, date: string, status: string) => ({ id, date, status, areaName: 'Churrasqueira', shift: '' })
    const items = upcomingItems({
      reservations: [
        reservation('a', '2026-12-26', 'Confirmed'), reservation('b', '2026-12-24', 'Pending'), reservation('c', '2026-12-20', 'Confirmed'),
        reservation('d', '2026-12-27', 'Confirmed'), reservation('e', '2026-12-28', 'Confirmed'), reservation('f', '2026-12-29', 'Confirmed'),
        reservation('g', '2026-12-30', 'Confirmed'), reservation('h', '2026-12-25', 'Refused'), reservation('i', '2026-12-23', 'Confirmed'),
      ] as never,
    }, '2026-12-23')
    expect(items.map((item) => item.key)).toEqual(['reservation-i', 'reservation-a', 'reservation-d', 'reservation-e', 'reservation-f'])
    expect(items[0]!.detail).toBe('O dia todo')
  })
})
