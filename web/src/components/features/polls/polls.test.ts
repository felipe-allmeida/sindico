import { describe, expect, it } from 'vitest'
import type { MyVote, Poll } from '../../../api/types'
import { addDays, myChoice, percentOf, votedByOthers, waitsForVote } from './polls'

function poll(mine: MyVote[], isOpen = true): Poll {
  return {
    id: 'p1', question: 'Q', explanation: '', counting: 'Unit', ownersOnly: false, openedAt: '2026-12-10T12:00:00Z', lastDay: '2026-12-20',
    endsAt: '2026-12-20T23:00:00Z', isOpen, closedAt: null, options: [], voted: 0, voters: 0, result: null, mine,
  }
}

describe('polls', () => {
  it('counts days across months and years', () => {
    expect(addDays('2026-12-16', 1)).toBe('2026-12-17')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-12-16', 365)).toBe('2027-12-16')
  })

  it('rounds the share down and gives none without votes', () => {
    expect(percentOf(5, 8)).toBe(62)
    expect(percentOf(2, 3)).toBe(66)
    expect(percentOf(8, 8)).toBe(100)
    expect(percentOf(0, 0)).toBe(0)
  })

  it('waits for a vote only while the poll is open and a unit of the person has none', () => {
    const missing = { voterId: 'a', voted: false, optionId: null }
    const given = { voterId: 'b', voted: true, optionId: 'x' }
    expect(waitsForVote(poll([given, missing]))).toBe(true)
    expect(waitsForVote(poll([given]))).toBe(false)
    expect(waitsForVote(poll([missing], false))).toBe(false)
    expect(waitsForVote(poll([]))).toBe(false)
  })

  it('shows the own choice and tells apart the vote another person gave for the unit', () => {
    const other = { voterId: 'a', voted: true, optionId: null }
    expect(myChoice(poll([other, { voterId: 'b', voted: true, optionId: 'x' }]))).toBe('x')
    expect(myChoice(poll([other]))).toBeNull()
    expect(votedByOthers(poll([other]))).toBe(true)
    expect(votedByOthers(poll([{ voterId: 'b', voted: true, optionId: 'x' }, { voterId: 'c', voted: false, optionId: null }]))).toBe(false)
  })
})
