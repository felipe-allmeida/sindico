import { t } from '../../../i18n'
import { daysBetween, fullDate, shortDate, todayISO } from '../../../lib/dates'

const MINUTE = 60_000
const HOUR = 60 * MINUTE

/**
 * How long ago an instant was, in words, as a list of requests says it: "now", "5 minutes ago", "3 hours ago",
 * "yesterday", "2 days ago", and the date itself after a month.
 */
export function ago(instant: string, now: Date = new Date()): string {
  const passed = now.getTime() - new Date(instant).getTime()
  if (passed < MINUTE) return t('now')
  if (passed < HOUR) return t('{{count}} minutes ago', { count: Math.floor(passed / MINUTE) })
  const day = todayISO(new Date(instant))
  const days = daysBetween(day, todayISO(now))
  if (days === 0) return t('{{count}} hours ago', { count: Math.floor(passed / HOUR) })
  if (days === 1) return t('yesterday')
  if (days < 30) return t('{{count}} days ago', { count: days })
  return day.slice(0, 4) === todayISO(now).slice(0, 4) ? shortDate(day) : fullDate(day)
}
