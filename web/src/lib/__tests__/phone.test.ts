import { describe, expect, it } from 'vitest'
import { isPhone, phoneLabel } from '../phone'

describe('phone', () => {
  it.each(['(51) 99999-0000', '51 3333-0000', '+55 51 99999 0000', '5551999990000', '+1 415 555 0100'])('%s is a phone', (text) => {
    expect(isPhone(text)).toBe(true)
  })

  it.each(['', '99999-0000', 'ramal 12', '51 99999-0000 ou 3333', '1234567890123456', 'paula@predio.test'])('"%s" is not a phone', (text) => {
    expect(isPhone(text)).toBe(false)
  })

  it('a Brazilian number is shown with the area code and the dash', () => {
    expect(phoneLabel('5551999990000')).toBe('(51) 99999-0000')
    expect(phoneLabel('555133330000')).toBe('(51) 3333-0000')
  })

  it('a number of another country is shown with the plus sign', () => {
    expect(phoneLabel('14155550100')).toBe('+14155550100')
    expect(phoneLabel('351912345678')).toBe('+351912345678')
  })
})
