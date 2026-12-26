// Takes each sample out of web/src/pages/design/DesignPage.tsx, as it is in a commit, and writes it beside its piece, as
// web/src/components/design-system/<piece>/<Piece>.example.tsx. What shows the theme and no piece (colours, sizes,
// spaces) goes to web/src/pages/design/foundations/. The page finds these files by itself.
// Each sample takes along the state and the constants of the page it uses, and the imports it needs.
// Usage: node scripts/split-by-screen/design.mjs [commit with the old page, origin/main by default]
import { existsSync, readdirSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { bare, names, old, remove, root, write } from './lib.mjs'

const PAGE = 'web/src/pages/design', PIECES = 'web/src/components/design-system'
/** The file of a sample whose first name is already the file of another one. */
const fileOf = { 'LineChart, broken line and mark': 'LineChartMark' }
/** What the page keeps for itself and no sample takes. */
const ofThePage = ['t', 'me', 'groups', 'group']

const lines = old(`${PAGE}/DesignPage.tsx`).split('\n')
const component = lines.findIndex((l) => l.startsWith('export function DesignPage'))
const guard = lines.findIndex((l, i) => i > component && /^ {2}if \(!me\.can/.test(l))
if (!lines.some((l) => /^\s*<Piece /.test(l))) throw new Error('The page has no sample in this commit: it was already split.')

const imports = []
let lastImport = 0
lines.forEach((line, i) => {
  let m
  if ((m = line.match(/^import (type )?\{([^}]*)\} from '([^']+)'/))) {
    for (const raw of m[2].split(',').map((s) => s.trim()).filter(Boolean)) {
      imports.push({ local: raw.replace(/^type /, '').split(' as ').pop(), spec: (m[1] && !raw.startsWith('type ') ? 'type ' : '') + raw, module: m[3] })
    }
  } else if ((m = line.match(/^import (\w+) from '([^']+)'/))) imports.push({ local: m[1], spec: m[1], module: m[2], whole: true })
  if (/^import /.test(line)) lastImport = i
})
imports.push({ local: 'ReactElement', spec: 'type ReactElement', module: 'react' }, { local: 'DesignPlace', spec: 'type DesignPlace', module: '../../components/features/design/design' })

/** Cuts lines into statements: each starts at a line with the given indentation and takes the comment above it. */
function statements(from, to, indent) {
  const list = []
  let open = null
  for (const line of lines.slice(from, to)) {
    if (!line.trim()) { open = null; continue }
    const starts = line.startsWith(indent) && /^[^\s\]})]/.test(line.slice(indent.length))
    const comment = starts && /^(\/\/|\/\*)/.test(line.slice(indent.length))
    if (starts && !(open?.onlyComment)) list.push((open = { lines: [], onlyComment: comment }))
    if (starts && !comment && open) open.onlyComment = false
    open?.lines.push(line)
  }
  return list.map((s) => {
    const text = s.lines.join('\n')
    const head = bare(text.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')).trim()
    const declared = head.match(/^(?:const|let) [[{]([^\]}]*)[\]}]/)?.[1].split(',').map((n) => n.trim()) ?? [head.match(/^(?:async )?(?:const|let|function|type|interface) (\w+)/)?.[1]]
    return { text, declared: declared.filter(Boolean) }
  })
}
let docStart = component
while (/^(\/\*\*| \*)/.test(lines[docStart - 1])) docStart--
const above = statements(lastImport + 1, docStart, '')
const inside = statements(component + 1, guard, '  ').filter((s) => !s.declared.some((n) => ofThePage.includes(n)))

/** Whether the code reads a value by its name: not the key of an object (`name:`) nor an attribute (`name={`). */
const reads = (code, name) => new RegExp(`(?<![\\w$])(?<![^.]\\.)(?<!</?)${name}\\b(?!:)(?!=[{'"])`).test(code)

/** The statements a piece of code uses, with those they use in turn, in the order of the page. */
function needed(code, list) {
  const taken = new Set()
  for (let text = code, grew = true; grew;) {
    grew = false
    for (const s of list) if (!taken.has(s) && s.declared.some((n) => reads(bare(text).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''), n))) { taken.add(s); text += '\n' + s.text; grew = true }
  }
  return list.filter((s) => taken.has(s))
}

const kebab = (name) => name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()
for (const dir of readdirSync(join(root, PIECES))) if (existsSync(join(root, PIECES, dir)) && !dir.includes('.')) for (const f of readdirSync(join(root, PIECES, dir))) if (f.endsWith('.example.tsx')) remove(`${PIECES}/${dir}/${f}`)
remove(`${PAGE}/foundations`)

let group = '', columns = false, start = -1, count = 0
const order = {}, written = new Set()
lines.forEach((line, i) => {
  const trimmed = line.trim()
  let m
  if ((m = trimmed.match(/^<Group \{\.\.\.group\('(\w+)'\)\}>/))) group = m[1]
  else if (trimmed === '<Columns>') columns = true
  else if (trimmed === '</Columns>') columns = false
  else if (trimmed.startsWith('<Piece ')) start = i
  if (trimmed !== '</Piece>' || start < 0) return
  const block = lines.slice(start, i + 1)
  start = -1
  const inner = block.slice(1, -1)
  const margin = Math.min(...inner.filter((l) => l.trim()).map((l) => l.match(/^ */)[0].length))
  const jsx = ['    ' + block[0].trim(), ...inner.map((l) => (l.trim() ? '      ' + l.slice(margin) : '')), '    </Piece>'].join('\n')
  const literal = block[0].match(/names="([^"]+)"/)?.[1]
  const first = (literal ?? block[0].match(/names=\{t\('([^']+)'\)\}/)[1]).split(/[, ]/)[0]
  const name = fileOf[literal] ?? first
  const file = literal && existsSync(join(root, PIECES, kebab(first))) ? `${PIECES}/${kebab(first)}/${name}.example.tsx` : `${PAGE}/foundations/${name}.example.tsx`
  if (written.has(file)) throw new Error(`Two samples would be written to ${file}. Name the file of the second one in fileOf, in this script.`)
  written.add(file)

  const setup = needed(jsx, inside)
  const top = needed([jsx, ...setup.map((s) => s.text)].join('\n'), above)
  const code = bare([...top.map((s) => s.text), ...setup.map((s) => s.text), jsx, 'ReactElement DesignPlace useTranslation'].join('\n'))
  const byModule = new Map()
  for (const item of imports.filter((item) => names(code, item.local))) {
    let module = item.module
    if (module.startsWith('.')) {
      module = relative(dirname(join(root, file)), join(root, PAGE, module)).replaceAll('\\', '/')
      if (!module.startsWith('.')) module = './' + module
    }
    const entry = byModule.get(module) ?? byModule.set(module, { whole: null, named: [] }).get(module)
    if (item.whole) entry.whole = item.spec
    else entry.named.push(item.spec)
  }
  const rank = (module) => (module === 'react' ? 0 : module === 'react-i18next' ? 1 : module.startsWith('@') ? 2 : 3)
  const importLines = [...byModule].sort((a, b) => rank(a[0]) - rank(b[0]) || a[0].localeCompare(b[0])).map(([module, entry]) => {
    const allTypes = !entry.whole && entry.named.every((n) => n.startsWith('type '))
    const named = allTypes ? entry.named.map((n) => n.slice(5)) : entry.named
    return `import ${allTypes ? 'type ' : ''}${entry.whole ?? ''}${entry.whole && named.length ? ', ' : ''}${named.length ? `{ ${named.join(', ')} }` : ''} from '${module}'`
  })
  order[group] = (order[group] ?? 0) + 10
  write(file, `${importLines.join('\n')}
${top.length ? '\n' + top.map((s) => s.text).join('\n\n') + '\n' : ''}
/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: '${group}', order: ${order[group]}${columns ? '' : ', wide: true'} }

export function Example(): ReactElement {
  const { t } = useTranslation()
${setup.map((s) => s.text + '\n').join('')}  return (
${jsx}
  )
}
`)
  count++
})
console.log(`${count} samples`)
