import i18n, { t } from '../../../i18n'
import type { AuditRole } from '../../../api/types'
import { daysBetween, timeOfDay, todayISO } from '../../../lib/dates'
import { roleLabel } from '../../../lib/labels'

/** One line of the audit, of the changes or of the reads, in words. */
export interface AuditLine {
  id: string
  /** The moment, as the server gave it. */
  at: string
  /** Who did it, by name. */
  who: string
  /** The role held then and, when it matters, from where: "Resident, on WhatsApp". */
  role: string
  /** What was done, before the name of the thing: "Corrected the entry". */
  phrase: string
  /** The thing it was done to, said in bold; empty when the phrase says it all. */
  item: string
  /** A smaller line under the phrase: the screen where it happened, or how many times in the day. */
  under: string
  /** The address the arrow of the line opens; none for what can no longer be opened. */
  to?: string
  /** The name of the screen the arrow opens. */
  opens: string
}

/** A name the server gave in code, such as move_out, made readable when there is no text for it. */
export const plain = (code: string) => code.replace(/_/g, ' ')

/** Who acted and in which role, from what the server recorded with the line. */
export function actorOf(record: { actorUserId: string | null; actorName: string | null; actorRole: AuditRole | null; source: string }): Pick<AuditLine, 'who' | 'role'> {
  const role = record.actorRole === 'Admin' ? t('Service administrator')
    : record.actorRole === 'System' || (record.actorRole === null && record.actorUserId === null) ? t('Automatically')
    : record.actorRole === null ? '' : roleLabel(record.actorRole)
  const who = record.actorUserId === null ? t('System')
    : record.actorName ?? (record.actorRole === 'Admin' ? t('Service administrator') : t('Someone outside the building'))
  // The administrator of the service without a name is not said twice.
  const said = who === role ? '' : role
  return { who, role: record.source === 'conversation' ? [said, t('on WhatsApp')].filter(Boolean).join(', ') : said }
}

/** The hour of a line, as 16h20. */
export const hourOf = (instant: string): string => timeOfDay(instant).replace(':', 'h')

/** The day of an instant in the time of the building, as YYYY-MM-DD. */
export const dayOf = (instant: string): string => todayISO(new Date(instant))

/** The name of a day over its lines: "Today, Wednesday, 23 December", "Yesterday, …" or the weekday, day and month. */
export function dayHeading(day: string, today: string = todayISO()): string {
  const [y, m, d] = day.split('-').map(Number)
  const text = new Intl.DateTimeFormat(i18n.language, { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', ...(y === Number(today.slice(0, 4)) ? {} : { year: 'numeric' }) })
    .format(Date.UTC(y!, m! - 1, d!))
  const distance = daysBetween(today, day)
  if (distance === 0) return t('Today, {{day}}', { day: text })
  if (distance === -1) return t('Yesterday, {{day}}', { day: text })
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** The lines of a page gathered by day, in the order they came. */
export function byDay<T extends AuditLine>(lines: readonly T[]): { day: string; lines: T[] }[] {
  const days: { day: string; lines: T[] }[] = []
  for (const line of lines) {
    const day = dayOf(line.at)
    const last = days.at(-1)
    if (last?.day === day) last.lines.push(line)
    else days.push({ day, lines: [line] })
  }
  return days
}
