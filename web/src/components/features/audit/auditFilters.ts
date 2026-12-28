import { t } from '../../../i18n'
import type { AuditRole } from '../../../api/types'
import { todayISO } from '../../../lib/dates'

/** The periods of the audit; it opens in the last thirty days. */
export const auditPeriods = ['today', '7d', '30d', 'year', 'custom'] as const
export type AuditPeriod = typeof auditPeriods[number]
export const openingPeriod: AuditPeriod = '30d'

export const auditPeriodOptions = (): { value: AuditPeriod; label: string }[] => [
  { value: 'today', label: t('Today') },
  { value: '7d', label: t('The last 7 days') },
  { value: '30d', label: t('The last 30 days') },
  { value: 'year', label: t('This year') },
  { value: 'custom', label: t('Choose dates') },
]

const isDay = (text: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(Date.parse(`${text}T12:00:00Z`))

const daysBefore = (day: string, days: number): string => new Date(Date.parse(`${day}T12:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10)

/**
 * The first and the last day a period asks the server for, in the calendar of the building. Dates set by hand are used
 * as they are, one side or both; a day that does not exist is no limit.
 */
export function periodDays(period: AuditPeriod, from: string, to: string, today: string = todayISO()): { from?: string; to?: string } {
  if (period === 'today') return { from: today, to: today }
  if (period === '7d') return { from: daysBefore(today, 6), to: today }
  if (period === '30d') return { from: daysBefore(today, 29), to: today }
  if (period === 'year') return { from: `${today.slice(0, 4)}-01-01`, to: today }
  return { ...(isDay(from) ? { from } : {}), ...(isDay(to) ? { to } : {}) }
}

/** Who did it, as a person filters by it: each choice is one or more roles the server recorded. */
const people: Record<string, { label: () => string; roles: readonly AuditRole[] }> = {
  management: { label: () => t('Manager and deputy'), roles: ['Manager', 'DeputyManager'] },
  staff: { label: () => t('Team'), roles: ['Staff'] },
  residents: { label: () => t('Residents'), roles: ['Resident', 'Counselor'] },
  system: { label: () => t('Automatically'), roles: ['System'] },
  admin: { label: () => t('Service administrator'), roles: ['Admin'] },
}

export const whoOptions = (): { value: string; label: string }[] => Object.entries(people).map(([value, group]) => ({ value, label: group.label() }))

/** The roles a choice of who stands for; none for no choice or one the screen does not know. */
export const rolesOf = (who: string): readonly AuditRole[] => people[who]?.roles ?? []

/** The actions a person filters the changes by, as the server takes them. */
export const actionOptions = (): { value: string; label: string }[] => [
  { value: 'Added', label: t('Added') },
  { value: 'Changed', label: t('Changed') },
  { value: 'Ended', label: t('Removed or cancelled') },
]
