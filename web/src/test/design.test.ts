import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, sep } from 'node:path'
import { describe, expect, it } from 'vitest'

const shared = /components\/design-system\//

/**
 * Every screen and component, except tests, stories and the shared pieces themselves (components/design-system). The
 * sample of a piece on the reference screen (`<Piece>.example.tsx`) is a screen like any other, and follows the rules.
 */
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return sources(path)
    if (!/\.tsx$/.test(name) || /\.(test|stories)\.tsx$/.test(name)) return []
    return shared.test(path.split(sep).join('/')) && !/\.example\.tsx$/.test(name) ? [] : [path]
  })
}

function offenders(pattern: RegExp): string[] {
  return sources('src').filter((path) => pattern.test(readFileSync(path, 'utf8'))).map((path) => path.split(sep).join('/'))
}

describe('the screens are built from the shared components and the MUI theme', () => {
  it('no screen has class names or inline styles: the look comes from MUI and sx', () => {
    expect(offenders(/\bclassName=|\bstyle=\{/)).toEqual([])
  })

  it('reads the samples of the pieces along with the screens', () => {
    expect(sources('src').map((path) => path.split(sep).join('/'))).toContain('src/components/design-system/button/Button.example.tsx')
    expect(sources('src').map((path) => path.split(sep).join('/'))).not.toContain('src/components/design-system/button/Button.tsx')
  })

  it('no screen writes a text size: sizes come from the variants of the theme', () => {
    expect(offenders(/\bfontSize\s*:/)).toEqual([])
  })

  it('no screen writes a colour: colours come from the palette by name', () => {
    expect(offenders(/['"`]#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/)).toEqual([])
  })

  it('no screen draws a field by hand: it uses Input, Select or Textarea', () => {
    expect(offenders(/<(input|select|textarea)[\s>]|@mui\/material\/(OutlinedInput|InputBase|NativeSelect|TextField)\b/)).toEqual([])
  })

  it('no screen picks a corner of its own: corners are those of a tag, a field, a box or a card, or round', () => {
    const corners = sources('src').flatMap((path) => [...readFileSync(path, 'utf8').matchAll(/borderRadius:\s*([^,}\s]+)/g)].map((m) => m[1]!))
    // A name (such as the sample of each corner on the reference screen) holds one of the values written elsewhere.
    expect(corners.filter((value) => !/^[A-Za-z_]\w*$/.test(value) && !['0.75', '1', '1.5', '2', '999', "'50%'"].includes(value))).toEqual([])
  })

  it('no screen writes its own title: it uses PageHeader', () => {
    // The home greets the person, the report is laid out for print, the sign-in and the access page sit in the frame of the sign-in, and the public pages of the site (landing pages, the missing page, the legal texts) sit outside the panel, so they keep their own header.
    expect(offenders(/<h1[\s>]|component="h1"/).filter((path) => !/(HomePage|ReportPage|LoginPage|AccessPage|LandingPage|NotFoundPage|LegalPage)\.tsx$/.test(path))).toEqual([])
  })

  it('no screen limits its own width: it takes the whole panel, in columns', () => {
    // Fields and small tables stay under 480px. The report is laid out for print.
    const wide = (source: string) => [...source.matchAll(/maxWidth\s*:\s*(\{[^}]*\}|[^,}\n]+)/g)]
      .some(([, value]) => [...value!.matchAll(/(\d+)(?!\d|ch|%|\w*\s*:)/g)].some(([, size]) => Number(size) >= 480))
    const limited = [...sources('src/pages'), ...sources('src/components/features')].filter((path) => wide(readFileSync(path, 'utf8')))
    expect(limited.map((path) => path.split(sep).join('/')).filter((path) => !path.endsWith('/ReportPage.tsx'))).toEqual([])
  })
})
