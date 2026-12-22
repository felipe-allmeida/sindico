import { describe, expect, it } from 'vitest'
import { dayFrom, monthFrom } from './bookingAddress'

describe('monthFrom', () => {
  it('keeps a month, past or future', () => {
    expect(monthFrom('2026-01')).toBe('2026-01')
    expect(monthFrom('2099-12')).toBe('2099-12')
  })

  it.each(['', '2026-13', '2026-00', '2026-1', '26-01', '2026-01-05', 'janeiro'])('refuses %j', (text) => {
    expect(monthFrom(text)).toBeNull()
  })
})

describe('dayFrom', () => {
  it('keeps a day of the calendar, a leap day included', () => {
    expect(dayFrom('2026-12-22')).toBe('2026-12-22')
    expect(dayFrom('2028-02-29')).toBe('2028-02-29')
  })

  it.each(['', '2026-02-29', '2026-04-31', '2026-13-01', '2026-12-00', '2026-12-2', '2026-12', 'hoje'])('refuses %j', (text) => {
    expect(dayFrom(text)).toBeNull()
  })
})
