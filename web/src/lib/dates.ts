import i18n, { t } from '../i18n'

// Appointment dates arrive as YYYY-MM-DD and are in the Brasília time zone.
const zone = 'America/Sao_Paulo'
const DAY = 86_400_000

/** Today in Brasília, as YYYY-MM-DD. */
export function todayISO(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}

function utcOf(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number)
  return Date.UTC(y!, m! - 1, d!)
}

export function daysBetween(fromISO: string, toISO: string): number {
  return Math.round((utcOf(toISO) - utcOf(fromISO)) / DAY)
}

/** Formats a calendar date. It is already a date, so it is formatted in UTC to keep the same day. */
function formatDate(iso: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(i18n.language, { timeZone: 'UTC', ...options }).format(utcOf(iso))
}

/** Day and month, such as 08/12 in pt-BR. */
export function shortDate(iso: string): string {
  return formatDate(iso, { day: '2-digit', month: '2-digit' })
}

/** Day, month and year, such as 08/12/2026 in pt-BR. */
export function fullDate(iso: string): string {
  return formatDate(iso, { day: '2-digit', month: '2-digit', year: 'numeric' })
}

/** Day and month in words, such as "28 de setembro" in pt-BR, with the year when it is not the current one. */
export function dayAndMonth(iso: string, today: string = todayISO()): string {
  return formatDate(iso, { day: 'numeric', month: 'long', ...(iso.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' }) })
}

/** The short name of the month of a date, such as "dez" in pt-BR. */
export function shortMonth(iso: string): string {
  return formatDate(iso, { month: 'short' }).replace('.', '')
}

/** Distance in days, in words: today, tomorrow, in 3 days, yesterday, 2 days ago. */
export function relativeDay(iso: string, today: string = todayISO()): string {
  const n = daysBetween(today, iso)
  if (n === 0) return t('today')
  if (n === 1) return t('tomorrow')
  if (n === -1) return t('yesterday')
  return n > 0 ? t('in {{count}} days', { count: n }) : t('{{count}} days ago', { count: -n })
}

/** Weekday, day and month, capitalized, such as "Sábado, 6 de dezembro" in pt-BR. */
export function longToday(now: Date = new Date()): string {
  const text = new Intl.DateTimeFormat(i18n.language, { timeZone: zone, weekday: 'long', day: 'numeric', month: 'long' }).format(now)
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** Month and year of an instant, such as "dez/2026" in pt-BR. */
export function monthYear(instant: string): string {
  const parts = new Intl.DateTimeFormat(i18n.language, { timeZone: zone, month: 'short', year: 'numeric' }).formatToParts(new Date(instant))
  const month = parts.find((p) => p.type === 'month')?.value.replace('.', '') ?? ''
  const year = parts.find((p) => p.type === 'year')?.value ?? ''
  return `${month}/${year}`
}

/** Time of day of an instant in Brasília, such as 15:30. */
export function timeOfDay(instant: string): string {
  return new Intl.DateTimeFormat(i18n.language, { timeZone: zone, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(instant))
}

/** When an instant is, in words: "today at 15:30", "tomorrow at 09:00", "yesterday at 18:00" or "08/12 at 09:00". */
export function whenLabel(instant: string, now: Date = new Date()): string {
  const day = todayISO(new Date(instant))
  const n = daysBetween(todayISO(now), day)
  const time = timeOfDay(instant)
  if (n === 0) return t('today at {{time}}', { time })
  if (n === 1) return t('tomorrow at {{time}}', { time })
  if (n === -1) return t('yesterday at {{time}}', { time })
  return t('{{date}} at {{time}}', { date: shortDate(day), time })
}

/** The current month in Brasília, as YYYY-MM. */
export function currentMonth(now: Date = new Date()): string {
  return todayISO(now).slice(0, 7)
}

/** A month moved forward or back by a number of months, as YYYY-MM. */
export function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split('-').map(Number)
  const index = y! * 12 + (m! - 1) + by
  return `${String(Math.floor(index / 12)).padStart(4, '0')}-${String((index % 12) + 1).padStart(2, '0')}`
}

/**
 * The weeks of a month, Monday to Sunday, each day as YYYY-MM-DD. The days of the first and the last week that
 * belong to another month are empty texts.
 */
export function calendarWeeks(month: string): string[][] {
  const [y, m] = month.split('-').map(Number)
  const days = new Date(Date.UTC(y!, m!, 0)).getUTCDate()
  const lead = (new Date(Date.UTC(y!, m! - 1, 1)).getUTCDay() + 6) % 7
  const cells = [...Array<string>(lead).fill(''), ...Array.from({ length: days }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)]
  while (cells.length % 7 !== 0) cells.push('')
  return Array.from({ length: cells.length / 7 }, (_, week) => cells.slice(week * 7, week * 7 + 7))
}

/** A month in words, such as "dezembro de 2026" in pt-BR. */
export function monthName(month: string): string {
  return formatDate(`${month}-01`, { month: 'long', year: 'numeric' })
}

/** The month written as yyyy-mm in an address, or the current one when it is missing, malformed or still to come. */
export function monthOrCurrent(text: string | null): string {
  const now = currentMonth()
  return text !== null && /^\d{4}-(0[1-9]|1[0-2])$/.test(text) && text <= now ? text : now
}
