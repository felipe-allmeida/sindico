import { describe, expect, it } from 'vitest'
import { accountFrom, accountText, summaryAddress } from './accountAddress'

describe('the account in the address', () => {
  it('leaves every account out of the address and names the general one', () => {
    expect(accountText(null)).toBeNull()
    expect(accountText('')).toBe('general')
    expect(accountText('Residencial')).toBe('Residencial')
  })

  it('reads a missing account as every account and the name general as the general one', () => {
    expect(accountFrom('')).toBeNull()
    expect(accountFrom('general')).toBe('')
    expect(accountFrom('Residencial')).toBe('Residencial')
  })

  it.each([null, '', 'Comercial'])('reads back the account it writes: %s', (account) => {
    expect(accountFrom(accountText(account) ?? '')).toBe(account)
  })

  it('links the summary of a month to the account chosen, and to every account when none is', () => {
    expect(summaryAddress('2026-11', null)).toBe('/accounts/summary?month=2026-11')
    expect(summaryAddress('2026-11', '')).toBe('/accounts/summary?month=2026-11&account=general')
    expect(summaryAddress('2026-11', 'Sala 2 & 3')).toBe('/accounts/summary?month=2026-11&account=Sala+2+%26+3')
  })
})
