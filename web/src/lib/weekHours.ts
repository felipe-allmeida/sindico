import i18n, { t } from '../i18n'

/** The days of the week by the names the API uses, from Monday to Sunday, which is the order they are shown in. */
export const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const

export type Weekday = (typeof weekdays)[number]

/**
 * The hours something is open on one day of the week, as HH:mm.
 * @remarks A closing time that is not after the opening is on the next day: from 19:00 to 01:00 runs past midnight.
 */
export type DayHours = {
  day: Weekday
  opens: string
  closes: string
}

/** The hours a day gets when it is turned on and no other day has hours to copy. */
export const defaultHours = { opens: '08:00', closes: '22:00' } as const

/** The name of a day of the week, whole. */
export function dayName(day: Weekday): string {
  const names: Record<Weekday, string> = {
    Monday: t('Monday'), Tuesday: t('Tuesday'), Wednesday: t('Wednesday'), Thursday: t('Thursday'),
    Friday: t('Friday'), Saturday: t('Saturday'), Sunday: t('Sunday'),
  }
  return names[day]
}

/** The name of a day of the week in three letters, for a line that lists several. */
function shortDayName(day: Weekday): string {
  const names: Record<Weekday, string> = {
    Monday: t('Mon'), Tuesday: t('Tue'), Wednesday: t('Wed'), Thursday: t('Thu'), Friday: t('Fri'), Saturday: t('Sat'), Sunday: t('Sun'),
  }
  return names[day]
}

/** The minutes from midnight of a time written as HH:mm. */
export function minutesOf(time: string): number {
  const [hours, minutes] = time.split(':').map(Number)
  return (hours || 0) * 60 + (minutes || 0)
}

/** Whether a text is a time of the day written as HH:mm. */
export const isTime = (text: string): boolean => /^([01]\d|2[0-3]):[0-5]\d$/.test(text)

/** A time as people say it: "9h" for 09:00 and "9h30" for 09:30. */
export function hourText(time: string): string {
  const [hours, minutes] = time.split(':')
  return t('{{hour}}h{{minutes}}', { hour: Number(hours), minutes: minutes === '00' ? '' : minutes })
}

/** The days in the order of the week, each at most once: the first told wins. */
export function inWeekOrder(days: readonly DayHours[]): DayHours[] {
  return weekdays.flatMap((day) => days.find((d) => d.day === day) ?? [])
}

/**
 * The days that share the same hours, named in a few words: every day, a run such as Monday to Friday, or a list.
 * @remarks A run needs three days or more that follow each other; two days are said one by one.
 */
function daysText(days: readonly Weekday[]): string {
  if (days.length === weekdays.length) return t('every day')
  const places = days.map((day) => weekdays.indexOf(day))
  const run = days.length > 2 && places.every((place, i) => i === 0 || place - (places[i - 1] ?? 0) === 1)
  const [first, last] = [days[0], days[days.length - 1]]
  if (run && first && last) return t('{{first}} to {{last}}', { first: shortDayName(first), last: shortDayName(last) })
  return new Intl.ListFormat(i18n.language, { style: 'long', type: 'conjunction' }).format(days.map(shortDayName))
}

/**
 * The hours of a week in one line, with the days of the same hours said together, such as
 * "Seg a sex, das 9h às 22h; sáb e dom, das 10h às 18h". An empty text when no day opens.
 */
export function scheduleSummary(days: readonly DayHours[]): string {
  const groups: { hours: string; opens: string; closes: string; days: Weekday[] }[] = []
  for (const day of inWeekOrder(days)) {
    const hours = `${day.opens}-${day.closes}`
    const group = groups.find((g) => g.hours === hours)
    if (group) group.days.push(day.day)
    else groups.push({ hours, opens: day.opens, closes: day.closes, days: [day.day] })
  }
  const text = groups
    .map((g) => t('{{days}}, from {{opens}} to {{closes}}', { days: daysText(g.days), opens: hourText(g.opens), closes: hourText(g.closes) }))
    .join('; ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** The hours of the first day that opens, given to every day of the week. */
export function sameEveryDay(days: readonly DayHours[]): DayHours[] {
  const first = inWeekOrder(days)[0] ?? defaultHours
  return weekdays.map((day) => ({ day, opens: first.opens, closes: first.closes }))
}

/**
 * The days with one of them turned on or off. A day turned on takes the hours of the first day that opens, so the
 * team types them once.
 */
export function withDay(days: readonly DayHours[], day: Weekday, open: boolean): DayHours[] {
  const rest = days.filter((d) => d.day !== day)
  if (!open) return inWeekOrder(rest)
  const like = inWeekOrder(days)[0] ?? defaultHours
  return inWeekOrder([...rest, { day, opens: like.opens, closes: like.closes }])
}

/** The days with the hours of one of them changed. */
export function withHours(days: readonly DayHours[], day: Weekday, hours: Partial<Pick<DayHours, 'opens' | 'closes'>>): DayHours[] {
  return days.map((d) => (d.day === day ? { ...d, ...hours } : d))
}

/**
 * Where the hours of a day fall on a bar that goes from 0h to 24h, each piece as the percent it starts at and its width.
 * @remarks Hours that run past midnight are two pieces: from the opening to the end of the bar, and from its start to the closing.
 */
export function barOf(opens: string, closes: string): { left: number; width: number }[] {
  if (!isTime(opens) || !isTime(closes)) return []
  const from = minutesOf(opens) / 14.4
  const to = minutesOf(closes) / 14.4
  if (to > from) return [{ left: from, width: to - from }]
  return [{ left: from, width: 100 - from }, ...(to > 0 ? [{ left: 0, width: to }] : [])]
}
