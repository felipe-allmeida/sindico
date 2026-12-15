import { describe, expect, it } from 'vitest'
import type { Notice } from '../../../api/types'
import { dayGroup, groupNotices, noticeTime } from './noticeGroups'

// Thursday, 10 December 2026: the week began on Monday the 7th.
const today = '2026-12-10'

describe('the stretch of time of a notice', () => {
  it('names the days near today, then the weeks and the months', () => {
    expect(dayGroup('2026-12-10', today)).toBe('Hoje')
    expect(dayGroup('2026-12-09', today)).toBe('Ontem')
    expect(dayGroup('2026-12-07', today)).toBe('Esta semana')
    expect(dayGroup('2026-12-06', today)).toBe('Semana passada')
    expect(dayGroup('2026-11-30', today)).toBe('Semana passada')
    expect(dayGroup('2026-12-01', today)).toBe('Semana passada')
    expect(dayGroup('2026-11-29', today)).toBe('Mês passado')
    expect(dayGroup('2026-09-15', today)).toBe('setembro de 2026')
  })

  it('tells apart the days of this month before last week', () => {
    expect(dayGroup('2026-12-28', '2026-12-31')).toBe('Esta semana')
    expect(dayGroup('2026-12-15', '2026-12-31')).toBe('Antes, neste mês')
  })

  it('on a Monday, yesterday is already last week but keeps its own name', () => {
    expect(dayGroup('2026-12-13', '2026-12-14')).toBe('Ontem')
    expect(dayGroup('2026-12-12', '2026-12-14')).toBe('Semana passada')
  })
})

describe('when a notice went out, under its group', () => {
  // Thursday, 10 December 2026, at noon in Brasília.
  const now = new Date('2026-12-10T15:00:00Z')

  it('gives the time for today and yesterday, in Brasília', () => {
    expect(noticeTime('2026-12-10T11:10:00Z', now)).toBe('08:10')
    expect(noticeTime('2026-12-09T20:40:00Z', now)).toBe('17:40')
    expect(noticeTime('2026-12-10T01:30:00Z', now)).toBe('22:30')
  })

  it('gives the weekday and the date for this week and last week, and only the date before', () => {
    expect(noticeTime('2026-12-07T13:00:00Z', now)).toBe('seg., 07/12')
    expect(noticeTime('2026-11-30T13:00:00Z', now)).toBe('seg., 30/11')
    expect(noticeTime('2026-11-29T13:00:00Z', now)).toBe('29/11')
    expect(noticeTime('2026-09-15T13:00:00Z', now)).toBe('15/09')
  })
})

describe('notices in groups', () => {
  const notice = (id: string, publishedAt: string): Notice => ({ id, title: id, body: '', publishedAt })

  it('puts the newest first and each stretch of time once', () => {
    const now = new Date('2026-12-10T15:00:00Z')
    const groups = groupNotices([
      notice('old', '2026-09-15T12:00:00Z'), notice('today', '2026-12-10T11:10:00Z'),
      notice('monday', '2026-12-07T20:00:00Z'), notice('earlier today', '2026-12-10T09:00:00Z'),
    ], now)

    expect(groups.map((g) => [g.label, g.notices.map((n) => n.id)])).toEqual([
      ['Hoje', ['today', 'earlier today']],
      ['Esta semana', ['monday']],
      ['setembro de 2026', ['old']],
    ])
  })

  it('counts the day in Brasília, so a notice late at night is still of that day', () => {
    // 01:30 in UTC on the 10th is 22:30 of the 9th in Brasília.
    expect(groupNotices([notice('night', '2026-12-10T01:30:00Z')], new Date('2026-12-10T15:00:00Z'))[0]!.label).toBe('Ontem')
  })
})
