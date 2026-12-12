import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { calendarWeeks, currentMonth, daysBetween, fullDate, longToday, monthOrCurrent, monthYear, relativeDay, shortDate, todayISO } from '../dates'

describe('condo dates', () => {
  it('today is the Brasília day, even when UTC has already rolled over', () => {
    expect(todayISO(new Date('2026-12-07T02:30:00Z'))).toBe('2026-12-06')
    expect(todayISO(new Date('2026-12-07T03:00:00Z'))).toBe('2026-12-07')
  })

  it('writes the distance in words', () => {
    const today = '2026-12-06'
    expect(relativeDay('2026-12-06', today)).toBe('hoje')
    expect(relativeDay('2026-12-07', today)).toBe('amanhã')
    expect(relativeDay('2026-12-09', today)).toBe('em 3 dias')
    expect(relativeDay('2026-12-05', today)).toBe('ontem')
    expect(relativeDay('2026-12-01', today)).toBe('há 5 dias')
    expect(relativeDay('2027-01-05', today)).toBe('em 30 dias')
  })

  it('formats short dates, full dates and the sign-up month', () => {
    expect(shortDate('2026-12-08')).toBe('08/12')
    expect(fullDate('2026-12-08')).toBe('08/12/2026')
    expect(monthYear('2026-09-10T12:00:00Z')).toBe('set/2026')
    expect(longToday(new Date('2026-12-06T15:00:00Z'))).toBe('Domingo, 6 de dezembro')
  })

  const day = fc.date({ min: new Date('2020-01-01T00:00:00Z'), max: new Date('2035-12-31T00:00:00Z'), noInvalidDate: true })
    .map((d) => d.toISOString().slice(0, 10))

  it('for any two dates, the distance one way is the negated distance back', () => {
    fc.assert(fc.property(day, day, (a, b) => daysBetween(a, b) === -daysBetween(b, a)))
  })

  it('for any three dates, distances add up (daylight saving does not interfere)', () => {
    fc.assert(fc.property(day, day, day, (a, b, c) => daysBetween(a, b) + daysBetween(b, c) === daysBetween(a, c)))
  })
})

describe('calendarWeeks', () => {
  it('starts each week on Monday and leaves empty what belongs to another month', () => {
    const december = calendarWeeks('2026-12')

    expect(december).toHaveLength(5)
    expect(december[0]).toEqual(['', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'])
    expect(december[4]).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '', '', ''])
  })

  it('has no empty day in a month of four whole weeks, and six weeks when the month needs them', () => {
    expect(calendarWeeks('2027-02')).toEqual([0, 1, 2, 3].map((week) => [1, 2, 3, 4, 5, 6, 7].map((d) => `2027-02-${String(week * 7 + d).padStart(2, '0')}`)))
    expect(calendarWeeks('2027-08')).toHaveLength(6)
    expect(calendarWeeks('2027-08')[0]).toEqual(['', '', '', '', '', '', '2027-08-01'])
    expect(calendarWeeks('2024-02').flat().filter(Boolean)).toHaveLength(29)
  })

  it('for any month, the weeks are whole and hold every day of the month once, in order', () => {
    fc.assert(fc.property(fc.integer({ min: 1990, max: 2100 }), fc.integer({ min: 1, max: 12 }), (year, m) => {
      const month = `${year}-${String(m).padStart(2, '0')}`
      const weeks = calendarWeeks(month)
      const days = weeks.flat().filter(Boolean)
      const last = new Date(Date.UTC(year, m, 0)).getUTCDate()
      return weeks.every((week) => week.length === 7 && week.some(Boolean))
        && days.length === last && days.every((day, i) => day === `${month}-${String(i + 1).padStart(2, '0')}`)
        && weeks.every((week) => week.every((day, column) => day === '' || (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7 === column))
    }))
  })
})

describe('the month in an address', () => {
  it('keeps a past month and the current one', () => {
    expect(monthOrCurrent('2026-01')).toBe('2026-01')
    expect(monthOrCurrent(currentMonth())).toBe(currentMonth())
  })

  it('falls back to the current month when it is missing, malformed or still to come', () => {
    for (const text of [null, '', '2026-13', '2026-1', 'january', '9999-12']) expect(monthOrCurrent(text)).toBe(currentMonth())
  })
})
