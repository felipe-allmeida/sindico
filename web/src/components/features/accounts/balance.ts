import type { MonthSummary } from '../../../api/types'

/**
 * The balance at the end of each month, worked out from the one balance the statements give: the months before it lose
 * the result of every month after them, and the months after it add their own. Nothing when the balance is not known
 * or its month is not among the months, since then a month in between would be missing.
 * @param months the months, oldest first, as YYYY-MM
 * @param results what each month left, in cents, in the same order
 * @param balanceCents the balance of the last statement
 * @param balanceOn the day of that balance, as YYYY-MM-DD
 */
export function balancesOf(months: readonly string[], results: readonly number[], balanceCents: number | null, balanceOn: string | null): number[] | null {
  if (balanceCents === null || balanceOn === null) return null
  const anchor = months.indexOf(balanceOn.slice(0, 7))
  if (anchor < 0) return null
  return months.map((_, i) => {
    if (i <= anchor) return balanceCents - results.slice(i + 1, anchor + 1).reduce((sum, cents) => sum + cents, 0)
    return balanceCents + results.slice(anchor + 1, i + 1).reduce((sum, cents) => sum + cents, 0)
  })
}

/** How many things each month still has to check in one account, or in all of them when the account is null, by month; a month with nothing to check is left out. */
export function toCheckOf(summaries: readonly (MonthSummary | undefined)[], account: string | null): Map<string, number> {
  const counts = new Map<string, number>()
  for (const summary of summaries) {
    const open = (summary?.findings ?? []).filter((finding) => finding.verdict === null && (account === null || finding.account === account)).length
    if (summary && open > 0) counts.set(summary.month, open)
  }
  return counts
}

/** The entries a month still has to check, so each one is marked where it is listed. */
export function entriesToCheck(summary: MonthSummary | undefined): Set<string> {
  return new Set((summary?.findings ?? []).filter((finding) => finding.verdict === null).flatMap((finding) => finding.entries.map((entry) => entry.id)))
}
