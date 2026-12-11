import type { RosterEntry, RosterLine, RosterProblem } from '../api/types'
import { t } from '../i18n'
import { kindLabel } from './labels'

const problemText: Record<RosterProblem, (line: Pick<RosterLine, 'note'>) => string> = {
  NumberRequired: () => t('The unit number is missing.'),
  LabelTooLong: () => t('The part, the block or the number is too long.'),
  NameRequired: () => t('A new person needs a name.'),
  InvalidEmail: () => t('This is not an e-mail address. Keep one address only.'),
  NoEmail: () => t('No e-mail: only the unit is saved, without this person.'),
  InvalidPhone: () => t('The phone was not understood and will not be saved.'),
  PhoneTaken: () => t('This phone belongs to another person and will not be saved for this one.'),
  UnknownKind: () => t('The role was not understood: the person enters as owner.'),
  Repeated: () => t('This line repeats an earlier one and changes nothing.'),
  Unsure: (line) => t('The automatic reading was unsure: {{note}}', { note: line.note }),
  Unverified: () => t('The e-mail or the phone was not found in the file as written. Compare with the original.'),
}

/** What a problem of a line means, in a sentence, or the name of the problem when the site does not know it. */
export const problemLabel = (problem: RosterProblem, line: Pick<RosterLine, 'note'>): string =>
  (problemText as Record<string, ((line: Pick<RosterLine, 'note'>) => string) | undefined>)[problem]?.(line) ?? problem

const blocking: readonly string[] = ['NumberRequired', 'LabelTooLong', 'NameRequired', 'InvalidEmail']

/** Whether a problem keeps the list from being saved until the line is corrected or removed. */
export const blocks = (problem: RosterProblem): boolean => blocking.includes(problem)

/** Whether the line names a person who enters or already is in the building. */
const hasPerson = (line: Pick<RosterLine, 'person'>): boolean => line.person === 'New' || line.person === 'Known'

/** Whether saving the line changes something: a unit, a person or a link that the building does not have yet. */
export const isNew = (line: Pick<RosterLine, 'unitExists' | 'person' | 'linkExists'>): boolean =>
  !line.unitExists || line.person === 'New' || (hasPerson(line) && !line.linkExists)

/** How a line is shown: to correct, to look at, new, or already in the building. */
export function lineTone(line: Pick<RosterLine, 'blocked' | 'problems' | 'unitExists' | 'person' | 'linkExists'>): 'bad' | 'wait' | 'good' | 'off' {
  if (line.blocked) return 'bad'
  if (line.problems.length > 0) return 'wait'
  return isNew(line) ? 'good' : 'off'
}

const toneText = {
  bad: () => t('Correct'),
  wait: () => t('Look'),
  good: () => t('New'),
  off: () => t('Already registered'),
}

/** How a line stands, in a word or two. */
export const lineStatus = (line: Parameters<typeof lineTone>[0]): string => toneText[lineTone(line)]()

export interface RosterSummary {
  units: number
  newUnits: number
  people: number
  newPeople: number
  links: number
  newLinks: number
  /** Lines that name a person who stays out for lack of an e-mail. */
  leftOut: number
  /** Lines to correct or remove before saving. */
  blocked: number
  /** Lines that can be saved but have something for a person to look at. */
  doubts: number
}

/** Counts what a checked list holds: each unit and each person once, however many lines name them. */
export function summarize(lines: RosterLine[]): RosterSummary {
  const units = new Map<string, boolean>()
  const people = new Map<string, boolean>()
  let [links, newLinks] = [0, 0]
  for (const line of lines) {
    if (line.number) units.set([line.part, line.block, line.number].join('\u0000'), line.unitExists)
    if (!hasPerson(line)) continue
    people.set(line.email, line.person === 'Known')
    if (line.problems.includes('Repeated')) continue
    links += 1
    if (!line.linkExists) newLinks += 1
  }
  const fresh = (known: Map<string, boolean>) => [...known.values()].filter((exists) => !exists).length
  return {
    units: units.size, newUnits: fresh(units), people: people.size, newPeople: fresh(people), links, newLinks,
    leftOut: lines.filter((line) => line.problems.includes('NoEmail')).length,
    blocked: lines.filter((line) => line.blocked).length,
    doubts: lines.filter((line) => !line.blocked && line.problems.length > 0).length,
  }
}

/** The line as it goes back to the API: what was read or typed, without what the API said about it. */
export function toEntry(line: RosterEntry): RosterEntry {
  const { part, block, number, name, kind, email, phone, note, unverified } = line
  return { part, block, number, name, kind, email, phone, note, unverified }
}

/**
 * The line after a person corrected it. What the automatic reading doubted no longer applies, because a person
 * has now looked at the line.
 */
export function corrected(values: Pick<RosterEntry, 'part' | 'block' | 'number' | 'name' | 'kind' | 'email' | 'phone'>): RosterEntry {
  const text = (value: string) => value.trim().replace(/\s+/g, ' ')
  return {
    part: text(values.part), block: text(values.block), number: text(values.number), name: text(values.name), kind: values.kind,
    email: values.email.trim(), phone: text(values.phone), note: '', unverified: false,
  }
}

/**
 * A spreadsheet to fill in, as CSV text: the columns the import reads straight, and two example lines. It starts
 * with the mark that makes Excel read the accents, and uses the separator Excel in Portuguese expects.
 */
export function rosterTemplate(): string {
  const rows = [
    [t('Unit'), t('Block'), t('Name'), t('Role'), t('E-mail'), t('Mobile')],
    ['101', '', t('Maria Example (erase this line)'), kindLabel('Owner'), 'maria@exemplo.com', '(51) 99999-0001'],
    ['102', '', t('Short Stay Example (erase this line)'), kindLabel('Operator'), 'reservas@exemplo.com', '(51) 99999-0002'],
  ]
  return '\uFEFF' + rows.map((row) => row.join(';')).join('\r\n') + '\r\n'
}
