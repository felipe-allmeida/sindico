import i18n from '../../../i18n'
import type { Ticket } from '../../../api/types'
import type { Tone } from '../../design-system/status-tag/StatusTag'
import { daysBetween, todayISO } from '../../../lib/dates'

/** A list drawn without bullets or the space the browser gives it. */
export const bare = { listStyle: 'none', m: 0, p: 0 } as const

/** Text cut after two lines. */
export const twoLines = { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' } as const

/** A ring beside the words about it. */
export const ringRow = { display: 'flex', alignItems: 'center', gap: 2 } as const

export const ringText = { minWidth: 0, typography: 'body2' } as const

/** A strong link inside a card that leads to its next step. */
export const stepLink = { mt: 1.5, display: 'inline-block', fontWeight: 600, color: 'primary.main', textUnderlineOffset: 4 } as const

/** How a number moved since the month before: the arrow and the amount, judged when moving one way is better. */
export interface Change {
  text: string
  tone: Tone
}

/**
 * The change from the month before to this one, or nothing when either month has no number. `better` says which
 * way is good news; without it the change is told and not judged. `unit` follows the amount, as in "5 pts".
 */
export function changeOf(current: number | null | undefined, previous: number | null | undefined, better: 'up' | 'down' | null, unit = ''): Change | undefined {
  if (current == null || previous == null) return undefined
  const diff = current - previous
  const amount = `${new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 }).format(Math.abs(diff))}${unit}`
  if (diff === 0) return { text: `= ${amount}`, tone: 'off' }
  const good = better === null ? null : (diff > 0) === (better === 'up')
  return { text: `${diff > 0 ? '▲' : '▼'} ${amount}`, tone: good === null ? 'off' : good ? 'good' : 'bad' }
}

/** The change in percent of the month before, as "▲ 12%", or nothing when the month before had nothing to compare. */
export function percentChangeOf(current: number | undefined, previous: number | undefined, better: 'up' | 'down'): Change | undefined {
  if (current === undefined || previous === undefined || previous === 0) return undefined
  return changeOf(Math.round(((current - previous) / previous) * 100), 0, better, '%')
}

/** Cents as short reais for a tile or an axis, such as "R$ 41,3 mil" or "R$ 50 mil" in pt-BR. */
export function compactCents(cents: number): string {
  return new Intl.NumberFormat(i18n.language, { style: 'currency', currency: 'BRL', notation: 'compact', minimumFractionDigits: 0, maximumFractionDigits: 1 }).format(cents / 100).replace(/\s/g, ' ')
}

/** Requests opened and resolved in one week, the week named by its Monday. */
export interface WeekCount {
  week: string
  opened: number
  resolved: number
}

/** The requests opened and resolved in each of the last weeks, Monday to Sunday, the current one last. */
export function weeklyTickets(tickets: readonly Ticket[], weeks = 8, now: Date = new Date()): WeekCount[] {
  const today = todayISO(now)
  const monday = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7
  const start = (index: number) => todayISO(new Date(Date.parse(`${today}T12:00:00Z`) - (monday + 7 * index) * 86_400_000))
  const counts = Array.from({ length: weeks }, (_, i) => ({ week: start(weeks - 1 - i), opened: 0, resolved: 0 }))
  const weekOf = (instant: string) => {
    const days = daysBetween(todayISO(new Date(instant)), today)
    // The current week holds the days back to Monday; each seven days before it are one week more.
    const index = weeks - 1 - Math.floor((days - monday + 6) / 7)
    return days >= 0 && index >= 0 ? counts[index] : undefined
  }
  for (const ticket of tickets) {
    const opened = weekOf(ticket.openedAt)
    if (opened) opened.opened += 1
    const resolved = ticket.resolvedAt ? weekOf(ticket.resolvedAt) : undefined
    if (resolved) resolved.resolved += 1
  }
  return counts
}
