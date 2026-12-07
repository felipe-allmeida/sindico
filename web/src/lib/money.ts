import i18n from '../i18n'

/** The largest amount the accounts accept, in cents. */
export const maxCents = 1_000_000_000

/** Cents as Brazilian reais, such as "R$ 1.234,56" in pt-BR. */
export function formatCents(cents: number): string {
  return new Intl.NumberFormat(i18n.language, { style: 'currency', currency: 'BRL' }).format(cents / 100).replace(/ /g, ' ')
}

/**
 * Reads an amount typed the Brazilian way and returns it in cents, or null when it is not an amount.
 * The comma is the decimal mark and the dot separates thousands: "1.234,56", "1234,5", "45" and "R$ 45,00" are
 * amounts. A dot followed by one or two digits, as in "45.90", is read as the decimal mark.
 */
export function parseMoney(text: string): number | null {
  const clean = text.replace(/R\$/i, '').replace(/\s/g, '')
  let whole: string
  let cents = ''
  if (clean.includes(',')) {
    const parts = clean.split(',')
    if (parts.length !== 2) return null
    whole = parts[0]!
    cents = parts[1]!
    if (whole.includes('.') && !/^\d{1,3}(\.\d{3})+$/.test(whole)) return null
    whole = whole.replace(/\./g, '')
  } else if (/^\d{1,3}(\.\d{3})+$/.test(clean)) {
    whole = clean.replace(/\./g, '')
  } else if (/^\d+\.\d{1,2}$/.test(clean)) {
    ;[whole, cents] = clean.split('.') as [string, string]
  } else {
    whole = clean
  }

  if (!/^\d{1,10}$/.test(whole) || !/^\d{0,2}$/.test(cents)) return null
  return Number(whole) * 100 + Number(cents.padEnd(2, '0'))
}

/** The money totals of a list of entries, leaving the cancelled ones out; the same sums the server makes for a month. */
export function totalsOf(entries: { kind: 'Income' | 'Expense'; amountCents: number; voided: boolean }[]) {
  let incomeCents = 0
  let expenseCents = 0
  for (const entry of entries) {
    if (entry.voided) continue
    if (entry.kind === 'Income') incomeCents += entry.amountCents
    else expenseCents += entry.amountCents
  }
  return { incomeCents, expenseCents, resultCents: incomeCents - expenseCents }
}
