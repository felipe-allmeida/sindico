import { describe, expect, it } from 'vitest'
import { t } from '../i18n'
import { catalogFiles, ptBR } from '../i18n/pt-BR'

// Every source file of the site, as text, except tests and the catalog itself.
const sources = Object.entries(
  import.meta.glob<string>(['../**/*.{ts,tsx}', '!../**/*.test.{ts,tsx}', '!../**/*.stories.tsx', '!./**', '!../i18n/pt-BR/**', '!../components/design-system/**/*.pt-BR.ts'], {
    query: '?raw',
    import: 'default',
    eager: true,
  }),
)

const call = /\bt\(\s*(['"])((?:(?!\1)[^\\]|\\.)*)\1/g
const transKey = /i18nKey=(['"])((?:(?!\1).)*)\1/g

/** The texts one source file asks the catalog for. */
function keysOf(text: string): string[] {
  return [...[...text.matchAll(call)].map((match) => match[2]!.replace(/\\(.)/g, '$1')), ...[...text.matchAll(transKey)].map((match) => match[2]!)]
}

const common = 'common'

/**
 * The file of the catalog a source file writes its texts in: a screen and its components share one, each piece of the
 * design system has its own, and each other folder of src has one. A file at the root of src uses the common one.
 */
function areaOf(path: string): string {
  const file = path.replace(/^\.\.\//, '')
  return /^(?:pages|components\/features)\/([^/]+)\//.exec(file)?.[1]
    ?? /^components\/(design-system\/[^/]+)\//.exec(file)?.[1]
    ?? /^([^/]+)\//.exec(file)?.[1]
    ?? common
}

/** The texts of each file of the catalog, by the area it serves (`tickets`, `design-system/pager`, `common`). */
const catalogs = new Map(Object.entries(catalogFiles).map(([path, texts]) =>
  [/components\/(design-system\/[^/]+)\//.exec(path)?.[1] ?? /([^/]+)\.ts$/.exec(path)![1]!, texts] as const))

/** The texts each area uses, by area. */
const usedBy = new Map<string, Set<string>>()
for (const [path, text] of sources) {
  const keys = usedBy.get(areaOf(path)) ?? new Set<string>()
  for (const key of keysOf(text)) keys.add(key)
  usedBy.set(areaOf(path), keys)
}

function usedKeys(): Set<string> {
  return new Set([...usedBy.values()].flatMap((keys) => [...keys]))
}

const pluralSuffix = /_(zero|one|two|few|many|other)$/
const variables = (text: string) => [...text.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort()
const tags = (text: string) => [...text.matchAll(/<\/?(\w+)>/g)].map((m) => m[0]).sort()

// Under mutation testing the sources are instrumented copies, so reading them as text says nothing about the code.
const mutating = process.env.STRYKER_MUTATOR_WORKER !== undefined

describe.skipIf(mutating)('pt-BR catalog', () => {
  const used = usedKeys()

  it('finds the texts used in the code', () => {
    expect(used.size).toBeGreaterThan(50)
    expect(used).toContain('Sign in to the panel')
  })

  it('reads the catalog file by file', () => {
    expect(catalogs.size).toBeGreaterThan(20)
    expect([...catalogs.keys()]).toEqual(expect.arrayContaining([common, 'tickets', 'design-system/pager']))
    expect(areaOf('../pages/tickets/TicketsPage.tsx')).toBe('tickets')
    expect(areaOf('../components/features/tickets/TicketRow.tsx')).toBe('tickets')
    expect(areaOf('../components/design-system/pager/Pager.example.tsx')).toBe('design-system/pager')
    expect(areaOf('../lib/labels.ts')).toBe('lib')
    expect(areaOf('../main.tsx')).toBe(common)
  })

  it('translates every text used in the code, in the file of the screen that uses it or in the common one', () => {
    // A text that only the file of another screen translates is missing here: that screen may drop it at any time.
    const has = (texts: Record<string, string> | undefined, key: string) => texts !== undefined && (key in texts || (`${key}_one` in texts && `${key}_other` in texts))
    const missing = [...usedBy].flatMap(([area, keys]) =>
      [...keys].filter((key) => !has(catalogs.get(area), key) && !has(catalogs.get(common), key)).map((key) => `${area}: ${key}`))
    expect(missing).toEqual([])
  })

  it('has no translation that the code no longer uses, in any file', () => {
    const unused = [...catalogs].flatMap(([area, texts]) => {
      const mine = area === common ? used : usedBy.get(area) ?? new Set<string>()
      return Object.keys(texts).filter((key) => !mine.has(key.replace(pluralSuffix, ''))).map((key) => `${area}: ${key}`)
    })
    expect(unused).toEqual([])
  })

  it('translates a text the same way in every file that has it', () => {
    const places = new Map<string, Map<string, string[]>>()
    for (const [area, texts] of catalogs) {
      for (const [key, value] of Object.entries(texts)) {
        const values = places.get(key) ?? new Map<string, string[]>()
        values.set(value, [...(values.get(value) ?? []), area])
        places.set(key, values)
      }
    }
    const different = [...places].filter(([, values]) => values.size > 1)
      .map(([key, values]) => `${key}: ${[...values].map(([value, areas]) => `"${value}" (${areas.join(', ')})`).join(' / ')}`)
    expect(different).toEqual([])
  })

  it('says zero in the plural, as people speak', () => {
    expect(t('{{count}} units', { count: 0 })).toBe('0 unidades')
    expect(t('{{count}} units', { count: 1 })).toBe('1 unidade')
    expect(t('{{count}} units', { count: 2 })).toBe('2 unidades')
    expect(t('{{count}} units created.', { count: 0 })).toBe('0 unidades criadas.')
  })

  it('keeps the variables and markup of the English text', () => {
    const broken = Object.entries(ptBR).filter(([key, value]) => {
      const english = key.replace(pluralSuffix, '')
      return value.trim() === '' || variables(english).join() !== variables(value).join() || tags(english).join() !== tags(value).join()
    })
    expect(broken).toEqual([])
  })
})
