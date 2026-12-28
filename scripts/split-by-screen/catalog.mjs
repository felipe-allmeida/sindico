// Puts the translations of the old one-file catalog (web/src/i18n/pt-BR.ts, as it is in a commit) into the catalog
// split by screen: web/src/i18n/pt-BR/<area>.ts and, for each piece of the design system, <Piece>.pt-BR.ts beside it.
// A text goes to the file of the only area whose code uses it, or to common.ts when two or more areas use it. What is
// already in place is left alone, so this also serves a branch that still added its texts to the old file: after
// bringing main, run it with the commit of the branch (HEAD) and only the new texts are placed.
// A text no code uses is listed and left out.
// With --fresh the split catalog is written anew from the old file, which is what redoing the split over a newer main
// needs: texts main changed or dropped do not stay behind.
// Usage: node scripts/split-by-screen/catalog.mjs [commit with the old file, origin/main by default] [--fresh]
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { old, remove, root, write } from './lib.mjs'

const SRC = join(root, 'web/src').replaceAll('\\', '/')
const objectOf = (text) => (0, eval)('(' + text.slice(text.indexOf('= {') + 2).trim() + ')')
// The paths are kept with forward slashes, which is how the rest of the script reads them, on Windows too.
const walk = (dir) => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : [join(dir, n).replaceAll('\\', '/')]))
const isCatalog = (p) => p.startsWith('i18n/pt-BR/') || p === 'i18n/pt-BR.ts' || /^components\/design-system\/.*\.pt-BR\.ts$/.test(p)
const files = walk(SRC).map((p) => p.slice(SRC.length + 1)).filter((p) => /\.tsx?$/.test(p) && !/\.(test|stories)\.tsx?$/.test(p) && !p.startsWith('test/') && !isCatalog(p))

/** The area of a source file, as web/src/test/catalog.test.ts reads it. */
function areaOf(path) {
  let m
  if ((m = path.match(/^(?:pages|components\/features)\/([^/]+)\//))) return m[1]
  if ((m = path.match(/^components\/design-system\/([^/]+)\//))) return 'design-system/' + m[1]
  if ((m = path.match(/^([^/]+)\//))) return m[1]
  return 'common'
}
if (process.argv.includes('--fresh')) {
  for (const path of walk(SRC).map((p) => p.slice(SRC.length + 1))) if (isCatalog(path) && path !== 'i18n/pt-BR/index.ts' && path !== 'i18n/pt-BR.ts') remove(`web/src/${path}`)
}
const usedBy = {}
for (const path of files) {
  const text = readFileSync(join(SRC, path), 'utf8')
  for (const m of text.matchAll(/\bt\(\s*(['"])((?:(?!\1)[^\\]|\\.)*)\1/g)) (usedBy[m[2].replace(/\\(.)/g, '$1')] ??= new Set()).add(areaOf(path))
  for (const m of text.matchAll(/i18nKey=(['"])((?:(?!\1).)*)\1/g)) (usedBy[m[2]] ??= new Set()).add(areaOf(path))
}

const pascal = (s) => s.replace(/(^|-)(\w)/g, (_, __, c) => c.toUpperCase())
const fileOf = (area) => (area.startsWith('design-system/') ? `web/src/components/${area}/${pascal(area.split('/')[1])}.pt-BR.ts` : `web/src/i18n/pt-BR/${area}.ts`)
function aboutOf(area) {
  if (area === 'common') return 'Texts that two or more screens or areas of the site use, and those of the files at the root of src.'
  if (area.startsWith('design-system/')) return `Texts of ${pascal(area.split('/')[1])} and of its sample on the reference screen.`
  const dirs = [`pages/${area}`, `components/features/${area}`, area].filter((d) => existsSync(join(SRC, d)) && d !== 'i18n')
  return `Texts of ${dirs.map((d) => `src/${d}`).join(' and ')}.`
}
const quote = (s) => (s.includes("'") && !s.includes('"') && !s.includes('\\') && !s.includes('\n') ? `"${s}"` : `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`)

const placed = {}
const catalog = (area) => (placed[area] ??= existsSync(join(root, fileOf(area))) ? objectOf(readFileSync(join(root, fileOf(area)), 'utf8')) : {})
const withoutPlural = (key) => key.replace(/_(zero|one|two|few|many|other)$/, '')
const added = {}, unused = []
for (const [key, value] of Object.entries(objectOf(old('web/src/i18n/pt-BR.ts')))) {
  const areas = usedBy[withoutPlural(key)] ?? usedBy[key]
  if (!areas) { unused.push(key); continue }
  const missing = [...areas].filter((area) => !(key in catalog(area)) && !(key in catalog('common')))
  if (missing.length === 0) continue
  const target = areas.size > 1 ? 'common' : missing[0]
  ;(added[target] ??= []).push([key, value])
  catalog(target)[key] = value
}
for (const [area, entries] of Object.entries(added)) {
  const file = fileOf(area)
  const lines = entries.map(([key, value]) => `  ${quote(key)}: ${quote(value)},`).join('\n')
  if (existsSync(join(root, file))) {
    const text = readFileSync(join(root, file), 'utf8')
    write(file, text.slice(0, text.lastIndexOf('}')) + lines + '\n' + text.slice(text.lastIndexOf('}')))
  } else write(file, `// ${aboutOf(area)}\nexport const texts: Record<string, string> = {\n${lines}\n}\n`)
  console.log(`${entries.length}\t${file}`)
}
remove('web/src/i18n/pt-BR.ts')
if (unused.length) console.log('No code uses, so they were left out:\n' + unused.map((key) => '  ' + key).join('\n'))
