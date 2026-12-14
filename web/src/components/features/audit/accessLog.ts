import { t } from '../../../i18n'
import type { AccessLogEntry } from '../../../api/types'
import { fullDate, timeOfDay, todayISO } from '../../../lib/dates'

/** A read of personal data in words: when, who, from where, what was opened and which data. */
export interface AccessRow {
  id: string
  when: string
  who: string
  source: string
  what: string
  fields: string
}

/** What the server writes when the administrator of the service enters a building. */
const adminEntry = 'admin_entry'

const sourceText: Record<string, () => string> = {
  api: () => t('on the site'),
  conversation: () => t('on WhatsApp'),
  documents: () => t('reading of documents'),
  system: () => t('automatic'),
}

const resourceText: Record<string, () => string> = {
  condo: () => t('Condo'),
  member: () => t('Person'),
}

const fieldText: Record<string, () => string> = {
  [adminEntry]: () => t('entry of the service administrator'),
  email: () => t('e-mail'),
  phone: () => t('phone'),
  name: () => t('name'),
}

/** A name the server gave in code, such as move_out, made readable when there is no text for it. */
const plain = (code: string) => code.replace(/_/g, ' ')

/**
 * The words of one read. Names come from the people of the building; the administrator of the service, who is not
 * one of them, is named by what the read was.
 */
export function describeAccess(entry: AccessLogEntry, names: ReadonlyMap<string, string>, condoName: string): AccessRow {
  const fields = entry.fields.split(',').filter(Boolean)
  const known = entry.actorUserId === null ? t('System') : names.get(entry.actorUserId)
  const who = known ?? (fields.includes(adminEntry) ? t('Service administrator') : t('Someone outside the building'))
  const item = entry.resource === 'condo' ? condoName : names.get(entry.resourceId)
  const kind = resourceText[entry.resource]?.() ?? plain(entry.resource)

  return {
    id: entry.id,
    when: t('{{date}} at {{time}}', { date: fullDate(todayISO(new Date(entry.at))), time: timeOfDay(entry.at) }),
    who,
    source: sourceText[entry.source]?.() ?? plain(entry.source),
    what: item ? `${kind} · ${item}` : kind,
    fields: fields.map((field) => fieldText[field]?.() ?? plain(field)).join(', '),
  }
}

/** Whether a read matches what was typed in the search, ignoring case and accents. */
export function matches(row: AccessRow, query: string): boolean {
  const fold = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
  return fold([row.who, row.source, row.what, row.fields].join(' ')).includes(fold(query.trim()))
}
