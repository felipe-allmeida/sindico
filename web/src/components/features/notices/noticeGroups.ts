import { t } from '../../../i18n'
import type { Notice } from '../../../api/types'
import { daysBetween, monthName, shiftMonth, todayISO } from '../../../lib/dates'

/** The notices published in one stretch of time, under its name. */
export interface NoticeGroup {
  label: string
  notices: Notice[]
}

/**
 * The stretch of time a day falls in, seen from today: today, yesterday, this week (from Monday), last week, earlier
 * this month, last month, or the month itself.
 */
export function dayGroup(day: string, today: string = todayISO()): string {
  const ago = daysBetween(day, today)
  // Monday is 0 and Sunday 6, so the days already gone this week are as many as the index of today.
  const weekday = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7
  if (ago <= 0) return t('Today')
  if (ago === 1) return t('Yesterday')
  if (ago <= weekday) return t('This week')
  if (ago <= weekday + 7) return t('Last week')
  const month = day.slice(0, 7)
  if (month === today.slice(0, 7)) return t('Earlier this month')
  if (month === shiftMonth(today.slice(0, 7), -1)) return t('Last month')
  return monthName(month)
}

/** The notices newest first, in groups by when they were published, each group once and in order. */
export function groupNotices(notices: readonly Notice[], now: Date = new Date()): NoticeGroup[] {
  const today = todayISO(now)
  const groups: NoticeGroup[] = []
  for (const notice of [...notices].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))) {
    const label = dayGroup(todayISO(new Date(notice.publishedAt)), today)
    const last = groups[groups.length - 1]
    if (last?.label === label) last.notices.push(notice)
    else groups.push({ label, notices: [notice] })
  }
  return groups
}
