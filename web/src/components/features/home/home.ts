import i18n from '../../../i18n'
import type { Ticket } from '../../../api/types'
import { todayISO } from '../../../lib/dates'

/** A list drawn without bullets or the space the browser gives it. */
export const bare = { listStyle: 'none', m: 0, p: 0 } as const

/** Text cut after two lines. */
export const twoLines = { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' } as const

/** A ring beside the words about it. */
export const ringRow = { display: 'flex', alignItems: 'center', gap: 2 } as const

export const ringText = { minWidth: 0, typography: 'body2' } as const

/** A strong link inside a card that leads to its next step. */
export const stepLink = { mt: 1.5, display: 'inline-block', fontWeight: 600, color: 'primary.main', textUnderlineOffset: 4 } as const

/** Cents as short reais for a tile or an axis, such as "R$ 41,3 mil" or "R$ 50 mil" in pt-BR. */
export function compactCents(cents: number): string {
  return new Intl.NumberFormat(i18n.language, { style: 'currency', currency: 'BRL', notation: 'compact', minimumFractionDigits: 0, maximumFractionDigits: 1 }).format(cents / 100).replace(/\s/g, ' ')
}

/**
 * How many requests waited for a solution at the end of each day given: opened up to that day and not resolved by
 * then. A request opened long before the first day still counts while it waits; one opened and resolved between two
 * of the days never shows.
 */
export function openAtEndOf(tickets: readonly Pick<Ticket, 'openedAt' | 'resolvedAt'>[], days: readonly string[]): number[] {
  const spans = tickets.map((ticket) => ({ opened: todayISO(new Date(ticket.openedAt)), resolved: ticket.resolvedAt ? todayISO(new Date(ticket.resolvedAt)) : null }))
  return days.map((day) => spans.filter(({ opened, resolved }) => opened <= day && (resolved === null || resolved > day)).length)
}

/** The last day of each of the weeks drawn, the last one being the end of the period. */
export function weekEnds(last: string, weeks = 8): string[] {
  return Array.from({ length: weeks }, (_, index) => todayISO(new Date(Date.parse(`${last}T12:00:00Z`) - (weeks - 1 - index) * 7 * 86_400_000)))
}
