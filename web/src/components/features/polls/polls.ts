import type { Poll } from '../../../api/types'
import { t } from '../../../i18n'
import { fullDate, todayISO } from '../../../lib/dates'

/** The furthest a last day can be, counted from today, as the API allows. */
export const maxDays = 365

/** The day a number of days after another, both as YYYY-MM-DD. */
export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y!, m! - 1, d! + days)).toISOString().slice(0, 10)
}

/** Whether the person can still give a vote that nobody gave yet: for one of their units, or their own. */
export function waitsForVote(poll: Poll): boolean {
  return poll.isOpen && poll.mine.some((vote) => !vote.voted)
}

/** The option the person chose, or null; the choice of another person of the same unit is never shown. */
export function myChoice(poll: Poll): string | null {
  return poll.mine.find((vote) => vote.optionId !== null)?.optionId ?? null
}

/** Whether someone else already voted for a unit of the person. */
export function votedByOthers(poll: Poll): boolean {
  return poll.mine.some((vote) => vote.voted && vote.optionId === null)
}

/** The share of the votes, rounded down as every percentage of the system. */
export function percentOf(count: number, votes: number): number {
  return votes === 0 ? 0 : Math.floor((count * 100) / votes)
}

/** When the poll closes, or when it closed, in words. */
export function closingLabel(poll: Poll): string {
  return poll.isOpen
    ? t('Closes on {{date}} at 20:00', { date: fullDate(poll.lastDay) })
    : t('Closed on {{date}}', { date: fullDate(todayISO(new Date(poll.closedAt ?? poll.endsAt))) })
}

/** How the votes are counted and who votes, in a few words each. */
export function rulesLabel(poll: Poll): string[] {
  return [
    poll.counting === 'Unit' ? t('One vote per unit') : t('One vote per person'),
    ...(poll.ownersOnly ? [t('Owners only')] : []),
  ]
}

/** How many voted, out of who can vote, as the poll counts. */
export function turnoutLabel(poll: Poll): string {
  return poll.counting === 'Unit'
    ? t('Units that voted: {{voted}} of {{voters}}', { voted: poll.voted, voters: poll.voters })
    : t('People who voted: {{voted}} of {{voters}}', { voted: poll.voted, voters: poll.voters })
}
