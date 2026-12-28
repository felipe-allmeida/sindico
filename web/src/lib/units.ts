import type { BlockWord, MapUnit } from '../api/types'
import { t } from '../i18n'

/** The most units a single range such as "101-104" may create, so that a typo does not create thousands. */
export const maxRange = 200

/**
 * Reads what the person typed into the list of unit numbers.
 * Numbers are separated by commas, semicolons or line breaks; "101-104" means 101, 102, 103 and 104.
 * Anything that is not a range of whole numbers is kept as typed, such as "LOJA 1" or "101A".
 */
export function parseUnitNumbers(text: string): string[] {
  const numbers: string[] = []
  for (const piece of text.split(/[,;\n]/).map((p) => p.trim().replace(/\s+/g, ' ')).filter(Boolean)) {
    const range = /^(\d{1,9})\s*-\s*(\d{1,9})$/.exec(piece)
    const from = range ? Number(range[1]) : 0
    const to = range ? Number(range[2]) : 0
    if (range && to >= from && to - from < maxRange) {
      for (let n = from; n <= to; n++) numbers.push(String(n))
    } else {
      numbers.push(piece.toUpperCase())
    }
  }
  return [...new Set(numbers)]
}

/** The word a building uses for its constructions, in the singular: "Torre" or "Bloco". */
export const blockWordLabel = (word: BlockWord): string => (word === 'Tower' ? t('Tower') : t('Block'))

/** The word a building uses for its constructions, in the plural: "Torres" or "Blocos". */
export const blockWordPlural = (word: BlockWord): string => (word === 'Tower' ? t('Towers') : t('Blocks'))

/** A tower as the screen calls it: "Torre A", or the single one of a building that names none. */
export const blockLabel = (word: BlockWord, block: string): string =>
  block === '' ? (word === 'Tower' ? t('No tower') : t('No block')) : `${blockWordLabel(word)} ${block}`

/**
 * The name of a line of the map of a tower, from the group the server gives each unit.
 * @remarks "f3" is the third floor, "r2" the third fifty of numbers that run on (101 to 150) and the empty text the
 * numbers that follow no pattern.
 */
export function groupLabel(group: string): string {
  const index = Number(group.slice(1))
  if (group.startsWith('f')) return t('Floor {{floor}}', { floor: index })
  if (group.startsWith('r')) return t('{{first}} to {{last}}', { first: index * 50 + 1, last: index * 50 + 50 })
  return t('Other numbers')
}

/** The lines of the map of a tower, in the order they are drawn: as the units come, with the ones of no pattern last. */
export function mapLines(units: readonly MapUnit[]): { group: string; units: MapUnit[] }[] {
  const lines = new Map<string, MapUnit[]>()
  for (const unit of units) lines.set(unit.group, [...(lines.get(unit.group) ?? []), unit])
  return [...lines].map(([group, of]) => ({ group, units: of })).sort((a, b) => Number(a.group === '') - Number(b.group === ''))
}

/** What a square of the map tells about its unit: who lives there is not said, only how many and what is missing. */
export function unitState(unit: Pick<MapUnit, 'people' | 'missingPhone'>): string {
  if (unit.people === 0) return t('Nobody in it')
  const people = t('{{count}} people', { count: unit.people })
  return unit.missingPhone ? `${people} · ${t('Phone missing')}` : people
}

/** The address of the list of units open on a condo and a tower. */
export function unitsAddress(part: string, block: string): string {
  const params = new URLSearchParams()
  if (part) params.set('part', part)
  if (block) params.set('block', block)
  return `/units${params.size > 0 ? `?${params.toString()}` : ''}`
}
