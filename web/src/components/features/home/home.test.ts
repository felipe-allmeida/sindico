import { describe, expect, it } from 'vitest'
import type { Ticket } from '../../../api/types'
import { changeOf, percentChangeOf, weeklyTickets } from './home'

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
