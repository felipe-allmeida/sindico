import i18n, { t } from '../../../i18n'
import type { AccessLogEntry } from '../../../api/types'
import { actorOf, plain, type AuditLine } from './auditLine'

/** A read of personal data in words: the line of the audit and which data were seen. */
export interface AccessLine extends AuditLine {
  data: string
}

/** What the server writes when the administrator of the service enters a building. */
const adminEntry = 'admin_entry'

/** What was opened, as a person filters by it and as the line says it. */
type Opened = { label: () => string; phrase: () => string; item?: () => string; to?: (id: string) => string; opens?: () => string }

const opened: Record<string, Opened> = {
  member: { label: () => t('Registration of a person'), phrase: () => t('Opened the registration of'), to: () => '/people', opens: () => t('People') },
  member_list: { label: () => t('List of people'), phrase: () => t('Saw the'), item: () => t('list of people'), to: () => '/people', opens: () => t('People') },
  employee_list: { label: () => t('Contacts of the employees'), phrase: () => t('Viewed the'), item: () => t('contacts of the employees'), to: () => '/employees', opens: () => t('Employees') },
  conversation: { label: () => t('Conversation with the assistant'), phrase: () => t('Read the conversation of'), to: (id) => `/conversations/${id}`, opens: () => t('Conversations') },
  conversation_list: { label: () => t('List of conversations with the assistant'), phrase: () => t('Saw the'), item: () => t('list of conversations with the assistant'), to: () => '/conversations', opens: () => t('Conversations') },
  conversation_summary: { label: () => t('Questions the assistant could not answer'), phrase: () => t('Looked at the'), item: () => t('questions the assistant could not answer'), to: () => '/conversations', opens: () => t('Conversations') },
  condo: { label: () => t('Entry in the building'), phrase: () => t('Entered the building') },
}

/** The kinds of thing opened a person can filter the reads by. */
export const openedKinds = (): { value: string; label: string }[] => Object.entries(opened).map(([value, kind]) => ({ value, label: kind.label() }))

/** Whether a kind of thing opened is one the screen knows, so a mistyped link filters by nothing. */
export const isOpenedKind = (value: string): boolean => value in opened

const fieldText: Record<string, () => string> = {
  [adminEntry]: () => t('entered to give support'),
  email: () => t('e-mail'),
  phone: () => t('phone'),
  name: () => t('name'),
  unit: () => t('unit'),
  messages: () => t('the whole conversation'),
  questions: () => t('questions'),
}

/** The data seen, as one sentence: "Name, phone and e-mail". */
function dataSeen(fields: string[]): string {
  const said = new Intl.ListFormat(i18n.language, { type: 'conjunction' }).format(fields.map((field) => fieldText[field]?.() ?? plain(field)))
  return said.charAt(0).toUpperCase() + said.slice(1)
}

/**
 * The words of one line of the reads: who opened what, how many times in the day and which data were seen. The entry
 * of the administrator of the service opens nothing.
 */
export function describeAccess(entry: AccessLogEntry): AccessLine {
  const kind = opened[entry.resource]
  return {
    id: entry.id,
    at: entry.at,
    ...actorOf({ ...entry, source: 'api' }),
    phrase: kind?.phrase() ?? t('Opened'),
    item: kind ? kind.item?.() ?? (kind.to ? entry.resourceName ?? t('a person who left the building') : '') : plain(entry.resource),
    under: entry.times > 1 ? t('{{count}} times in the day', { count: entry.times }) : '',
    to: kind?.to?.(entry.resourceId),
    opens: kind?.opens?.() ?? '',
    data: dataSeen(entry.fields.split(',').filter(Boolean)),
  }
}
