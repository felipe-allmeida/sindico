import { describe, expect, it } from 'vitest'
import type { Obligations, Ticket } from '../../../api/types'
import { changeOf, percentChangeOf, weeklyTickets } from './home'
import { buildingSummary } from './summary'

describe('change since the month before', () => {
  it('judges the change by the way that is better, and tells it without judging when no way is', () => {
    expect(changeOf(5, 3, 'down')).toEqual({ text: '▲ 2', tone: 'bad' })
    expect(changeOf(3, 5, 'down')).toEqual({ text: '▼ 2', tone: 'good' })
    expect(changeOf(50, 40, 'up', ' pts')).toEqual({ text: '▲ 10 pts', tone: 'good' })
    expect(changeOf(4, 4, 'up')).toEqual({ text: '= 0', tone: 'off' })
    expect(changeOf(7, 2, null)).toEqual({ text: '▲ 5', tone: 'off' })
  })

  it('says nothing when a month has no number', () => {
    expect(changeOf(5, null, 'up')).toBeUndefined()
    expect(changeOf(null, 5, 'up')).toBeUndefined()
    expect(percentChangeOf(100, 0, 'down')).toBeUndefined()
    expect(percentChangeOf(150, 100, 'down')).toEqual({ text: '▲ 50%', tone: 'bad' })
  })
})

describe('requests per week', () => {
  const ticket = (openedAt: string, resolvedAt: string | null = null) => ({ openedAt, resolvedAt }) as Ticket
  // Thursday, 10 December 2026, at noon in Brasília: the week began on Monday the 7th.
  const now = new Date('2026-12-10T15:00:00Z')

  it('counts each request in the week it was opened and in the week it was resolved, Monday to Sunday', () => {
    const weeks = weeklyTickets([
      ticket('2026-12-07T13:00:00Z'),
      ticket('2026-12-06T13:00:00Z', '2026-12-08T13:00:00Z'),
      ticket('2026-11-30T13:00:00Z'),
      ticket('2026-10-01T13:00:00Z', '2026-12-01T13:00:00Z'),
    ], 3, now)

    expect(weeks).toEqual([
      { week: '2026-11-23', opened: 0, resolved: 0 },
      { week: '2026-11-30', opened: 2, resolved: 1 },
      { week: '2026-12-07', opened: 1, resolved: 1 },
    ])
  })
})

describe('obligations in the summary of the building', () => {
  const line = (counts: Partial<Obligations>) => buildingSummary({ obligations: { open: 4, overdue: 0, dueSoon: 0, pending: 0, items: [], ...counts } })
    .find((l) => l.key === 'obligations')

  it('does not call the obligations up to date while some are still to be dated', () => {
    expect(line({ pending: 2 })).toMatchObject({ tone: 'wait', title: '2 obrigações a informar', detail: 'Nenhuma vencida' })
  })

  it('names the ones to be dated beside the ones due soon and the overdue', () => {
    expect(line({ dueSoon: 1, pending: 2 })).toMatchObject({ tone: 'wait', title: '1 obrigação vencendo em breve', detail: '2 a informar' })
    expect(line({ overdue: 1, pending: 3 })).toMatchObject({ tone: 'bad', detail: 'Nenhuma outra vencendo em breve · 3 a informar' })
    expect(line({})).toMatchObject({ tone: 'good', title: 'Obrigações em dia' })
  })
})
