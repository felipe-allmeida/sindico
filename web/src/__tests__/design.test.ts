import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, sep } from 'node:path'
import { describe, expect, it } from 'vitest'

const shared = /components\/(base|composed)$/

/** Every screen and component, except the tests and the shared pieces themselves (components/base and components/composed). */
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return shared.test(path.split(sep).join('/')) || name === '__tests__' ? [] : sources(path)
    return /\.tsx$/.test(name) ? [path] : []
  })
}

function offenders(pattern: RegExp): string[] {
  return sources('src').filter((path) => pattern.test(readFileSync(path, 'utf8'))).map((path) => path.split(sep).join('/'))
}

describe('the screens are built from the shared components', () => {
  it('no screen writes a text size in pixels: sizes come from the named scale', () => {
    expect(offenders(/text-\[\d+(\.\d+)?px\]/)).toEqual([])
  })

  it('no screen uses the default text sizes of Tailwind instead of the named scale', () => {
    expect(offenders(/\btext-(xs|sm|base|lg|xl|[2-9]xl)\b/)).toEqual([])
  })

  it('no screen styles a field by hand: it uses Input, Select or Textarea', () => {
    expect(offenders(/inputClass|<select[\s>]|<textarea[\s>]/)).toEqual([])
  })

  it('no screen draws a status pill by hand: it uses StatusTag', () => {
    expect(offenders(/rounded-full px-2\.5 py-0\.5/)).toEqual([])
  })

  it('no screen repeats the classes of a list with dividers: it uses List and ListItem', () => {
    expect(offenders(/flex flex-col divide-y divide-line|py-3 first:pt-0 last:pb-0/)).toEqual([])
  })

  it('no screen picks a corner by size: corners have names (tag, field, box, card) or are round', () => {
    expect(offenders(/\brounded(-[trbl]{1,2})?-(sm|md|lg|xl|[2-9]xl|\[)/)).toEqual([])
  })

  it('no screen writes a space in pixels: spaces come from the steps of 4', () => {
    expect(offenders(/[\s"'`:](p[xytblrse]?|m[xytblrse]?|gap(-[xy])?|space-[xy])-\[/)).toEqual([])
  })

  it('no screen writes its own title: it uses PageHeader', () => {
    // The home greets the person and the report is laid out for print, so they keep their own header.
    expect(offenders(/<h1[\s>]/).filter((path) => !/(HomePage|ReportPage|LoginPage)\.tsx$/.test(path))).toEqual([])
  })
})
