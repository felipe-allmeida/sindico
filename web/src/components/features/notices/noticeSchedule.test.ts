import { describe, expect, it } from 'vitest'
import { lastScheduleDay, nextDay, scheduleError, scheduleParts } from './noticeSchedule'

// 10:30 in Brasília.
const now = new Date('2026-12-25T13:30:00Z')

describe('the day and the time of a notice', () => {
  it('reads a moment in Brasília, also when the day there is not the day in UTC', () => {
    expect(scheduleParts('2026-12-28T11:00:00Z')).toEqual({ day: '2026-12-28', time: '08:00' })
    expect(scheduleParts('2026-12-29T02:59:00Z')).toEqual({ day: '2026-12-28', time: '23:59' })
    expect(scheduleParts('2027-01-01T03:00:00Z')).toEqual({ day: '2027-01-01', time: '00:00' })
  })

  it('finds the next day across months and years', () => {
    expect(nextDay('2026-12-25')).toBe('2026-12-26')
    expect(nextDay('2026-12-31')).toBe('2027-01-01')
    expect(nextDay('2028-02-28')).toBe('2028-02-29')
  })

  it('schedules up to one year from today', () => {
    expect(lastScheduleDay(now)).toBe('2027-12-25')
    expect(lastScheduleDay(new Date('2028-02-29T15:00:00Z'))).toBe('2029-02-28')
  })

  it('accepts a time ahead and refuses what passed, what is too far and what is not a day and a time', () => {
    expect(scheduleError('2026-12-25', '10:31', now)).toBeUndefined()
    expect(scheduleError('2027-12-25', '23:59', now)).toBeUndefined()
    expect(scheduleError('2026-12-25', '10:30', now)).toBe('Escolha um dia e um horário que ainda não passaram.')
    expect(scheduleError('2026-12-24', '23:00', now)).toBe('Escolha um dia e um horário que ainda não passaram.')
    expect(scheduleError('2027-12-26', '08:00', now)).toBe('Um aviso é agendado para até um ano à frente.')
    expect(scheduleError('', '08:00', now)).toBe('Escolha o dia e o horário.')
    expect(scheduleError('2026-12-28', '', now)).toBe('Escolha o dia e o horário.')
  })
})
