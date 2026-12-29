import { describe, expect, it } from 'vitest'

// Every source file of the site, as text, except tests, the pt-BR catalog and the articles of the public pages, which is
// where Portuguese belongs.
const sources = Object.entries(
  import.meta.glob<string>(['../**/*.{ts,tsx}', '!../**/*.test.{ts,tsx}', '!../**/*.stories.tsx', '!./**', '!../i18n/pt-BR/**', '!../components/design-system/**/*.pt-BR.ts', '!../i18n/articles.pt-BR.ts'], {
    query: '?raw',
    import: 'default',
    eager: true,
  }),
)

// Comments may name places and people, such as Brasília, so they are removed before checking.
// Line breaks inside block comments are kept, so line numbers still match the file.
function withoutComments(code: string): string {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ''))
    .replace(/(^|\s)\/\/.*$/gm, '$1')
}

const accented = /[áàâãéêíóôõúüçÁÀÂÃÉÊÍÓÔÕÚÜÇ]/

// Under mutation testing the sources are instrumented copies, so reading them as text says nothing about the code.
const mutating = process.env.STRYKER_MUTATOR_WORKER !== undefined

describe.skipIf(mutating)('site source', () => {
  it('reads the source files', () => {
    expect(sources.length).toBeGreaterThan(10)
  })

  it('writes texts in English and leaves Portuguese to the pt-BR catalog', () => {
    const offenders = sources.flatMap(([file, text]) =>
      withoutComments(text)
        .split('\n')
        .flatMap((line, i) => (accented.test(line) ? [`${file}:${i + 1}`] : [])),
    )
    expect(offenders).toEqual([])
  })

  it('ignores comments but not strings', () => {
    const code = ['// Brasília', '/** "Sábado" */', "const url = 'http://x' // São Paulo", "const label = 'Clínica'"].join('\n')
    expect(withoutComments(code).split('\n').map((line) => accented.test(line))).toEqual([false, false, false, true])
  })
})
