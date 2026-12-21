import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, sep } from 'node:path'
import { describe, expect, it } from 'vitest'

const shared = /components\/design-system$/

/** Every screen and component, except tests, stories and the shared pieces themselves (components/design-system). */
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return shared.test(path.split(sep).join('/')) ? [] : sources(path)
    return /\.tsx$/.test(name) && !/\.(test|stories)\.tsx$/.test(name) ? [path] : []
  })
}

function offenders(pattern: RegExp): string[] {
  return sources('src').filter((path) => pattern.test(readFileSync(path, 'utf8'))).map((path) => path.split(sep).join('/'))
}

describe('the screens are built from the shared components and the MUI theme', () => {
  it('no screen has class names or inline styles: the look comes from MUI and sx', () => {
    expect(offenders(/\bclassName=|\bstyle=\{/)).toEqual([])
  })

  it('no screen writes a text size: sizes come from the variants of the theme', () => {
    expect(offenders(/\bfontSize\s*:/)).toEqual([])
  })

  it('no screen writes a colour: colours come from the palette by name', () => {
    expect(offenders(/['"`]#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/)).toEqual([])
  })

  it('a drawing uses no status colour: green, yellow and red keep their meaning', () => {
    const drawings = sources('src').filter((path) => /Art\.tsx$/.test(path))
    expect(drawings.length).toBeGreaterThan(0)
    expect(drawings.filter((path) => /\b(success|warning|error)\./.test(readFileSync(path, 'utf8'))).map((path) => path.split(sep).join('/'))).toEqual([])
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
    // The home greets the person, the report is laid out for print, and the sign-in and the access page sit in the frame of the sign-in, so they keep their own header.
    expect(offenders(/<h1[\s>]|component="h1"/).filter((path) => !/(HomePage|ReportPage|LoginPage|AccessPage|LandingPage|NotFoundPage)\.tsx$/.test(path))).toEqual([])
  })
})
