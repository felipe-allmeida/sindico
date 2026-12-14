import { describe, expect, it } from 'vitest'
import { t } from '../i18n'
import { ptBR } from '../i18n/pt-BR'

// Every source file of the site, as text, except tests and the catalog itself.
const sources = Object.entries(
  import.meta.glob<string>(['../**/*.{ts,tsx}', '!../**/*.test.{ts,tsx}', '!../**/*.stories.tsx', '!./**', '!../i18n/pt-BR.ts'], {
    query: '?raw',
    import: 'default',
    eager: true,
  }),
)

const call = /\bt\(\s*(['"])((?:(?!\1)[^\\]|\\.)*)\1/g
const transKey = /i18nKey=(['"])((?:(?!\1).)*)\1/g

function usedKeys(): Set<string> {
  const keys = new Set<string>()
  for (const [, text] of sources) {
    for (const match of text.matchAll(call)) keys.add(match[2]!.replace(/\\(.)/g, '$1'))
    for (const match of text.matchAll(transKey)) keys.add(match[2]!)
  }
  return keys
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

  it('translates every text used in the code', () => {
    const missing = [...used].filter((key) => !(key in ptBR) && !(`${key}_one` in ptBR && `${key}_other` in ptBR))
    expect(missing).toEqual([])
  })

  it('has no translation that the code no longer uses', () => {
    const unused = Object.keys(ptBR).filter((key) => !used.has(key.replace(pluralSuffix, '')))
    expect(unused).toEqual([])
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
