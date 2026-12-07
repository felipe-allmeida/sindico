import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { daysBetween, fullDate, longToday, monthYear, relativeDay, shortDate, todayISO } from './dates'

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
