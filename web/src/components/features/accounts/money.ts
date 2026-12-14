import i18n, { t } from '../../../i18n'

const million = 1_000_000

function reais(value: number, digits: number): string {
  return new Intl.NumberFormat(i18n.language, { style: 'currency', currency: 'BRL', minimumFractionDigits: digits, maximumFractionDigits: digits })
    .format(value).replace(/ /g, ' ')
}

/**
 * An amount that fits a narrow box: whole reais, such as "R$ 123.457", and from a million up the millions with two
 * decimals, such as "R$ 1,23 mi". The full amount, with the cents, goes where there is room.
 */
export function shortCents(cents: number): string {
  const value = cents / 100
  if (Math.abs(value) >= million) return t('{{amount}} million', { amount: reais(value / million, 2) })
  // A few cents below zero round to zero, written without a sign.
  return reais(Math.round(value) || 0, 0)
}

/** The sum of a number over the items that have it, or nothing when none has it. */
export function sumOf<T>(items: readonly T[], pick: (item: T) => number | null): number | null {
  const values = items.map(pick).filter((value): value is number => value !== null)
  return values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0)
}
