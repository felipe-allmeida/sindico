/** How the general account is written in an address, since it has no name of its own. */
const general = 'general'

/**
 * The account a screen of the accounts shows, read from the address: `null` is every account the person reads and
 * the empty text is the general one.
 */
export function accountFrom(text: string): string | null {
  if (text === '') return null
  return text === general ? '' : text
}

/** The account as the address writes it; every account the person reads stays out of the address. */
export function accountText(account: string | null): string | null {
  if (account === null) return null
  return account === '' ? general : account
}

/** The address of the summary of a month, of the account chosen on the screen that links to it. */
export function summaryAddress(month: string, account: string | null): string {
  const text = accountText(account)
  return `/accounts/summary?${new URLSearchParams(text === null ? { month } : { month, account: text }).toString()}`
}
