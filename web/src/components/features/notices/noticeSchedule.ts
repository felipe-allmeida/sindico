import { t } from '../../../i18n'
import { todayISO } from '../../../lib/dates'

// The API reads the day and the time of a notice in the Brasília time zone.
const zone = 'America/Sao_Paulo'

/** The day and the time of a moment in Brasília, as the form shows them and the API reads them. */
export function scheduleParts(moment: string | Date): { day: string; time: string } {
  const at = new Date(moment)
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(at)
  return { day: todayISO(at), time }
}

/** The day after a day, both as YYYY-MM-DD. */
export function nextDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(Date.UTC(y!, m! - 1, d! + 1)).toISOString().slice(0, 10)
}

/** The last day a notice can be scheduled for: one year from today. */
export function lastScheduleDay(now: Date = new Date()): string {
  const today = todayISO(now)
  const rest = today.slice(4) === '-02-29' ? '-02-28' : today.slice(4)
  return `${Number(today.slice(0, 4)) + 1}${rest}`
}

/**
 * What is wrong with the day and the time chosen for a notice, or nothing when it can be scheduled for them.
 * @remarks The API checks again with its own clock: this only spares the person a refused sending.
 */
export function scheduleError(day: string, time: string, now: Date = new Date()): string | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^\d{2}:\d{2}$/.test(time)) return t('Choose the day and the time.')
  const current = scheduleParts(now)
  if (`${day}T${time}` <= `${current.day}T${current.time}`) return t('Choose a day and a time that have not passed yet.')
  if (day > lastScheduleDay(now)) return t('A notice is scheduled up to one year ahead.')
  return undefined
}
