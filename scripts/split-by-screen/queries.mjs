// Splits web/src/api/queries.ts, as it is in a commit, into one file of hooks for each module of the API, with an index
// that exports them all, so the screens keep importing from api/queries.
// Usage: node scripts/split-by-screen/queries.mjs [commit with the old file, origin/main by default]
import { about, moduleOfHooks } from './modules.mjs'
import { codeOf, declarations, imported, names, old, remove, write } from './lib.mjs'

const { imports, list } = declarations(old('web/src/api/queries.ts'))
const module = moduleOfHooks(list, codeOf, names)
const modules = {}
for (const d of list) (modules[module[d.name]] ??= []).push(d)
const shared = modules.shared ?? []

remove('web/src/api/queries.ts')
remove('web/src/api/queries')
for (const [name, own] of Object.entries(modules)) {
  // What goes to the shared file is used from the other files, so it is exported.
  const text = own.map((d) => (name === 'shared' && !d.exported ? d.text.replace(/^(async function|function|const|type|interface) /m, 'export $1 ') : d.text)).join('\n\n')
  const code = codeOf(text)
  const pick = (candidates) => candidates.filter((n) => names(code, n))
  const lines = [
    [pick(imported(imports, '@tanstack/react-query')), (n) => `import { ${n} } from '@tanstack/react-query'`],
    [pick(imported(imports, '../app/session/session')), (n) => `import { ${n} } from '../../app/session/session'`],
    [pick(imported(imports, './client')), (n) => `import { ${n} } from '../client'`],
    [pick(imported(imports, './types')).sort(), (n) => `import type { ${n} } from '../types'`],
    [name === 'shared' ? [] : pick(shared.map((d) => d.name)), (n) => `import { ${n} } from './shared'`],
  ].filter(([found]) => found.length).map(([found, line]) => line(found.join(', ')))
  write(`web/src/api/queries/${name}.ts`, `// ${about[name] ?? `The hooks of ${name}.`}\n${lines.join('\n')}\n\n${text}\n`)
}
const exportedShared = shared.filter((d) => d.exported).map((d) => d.name)
write('web/src/api/queries/index.ts', `/**
 * The hooks that read and change the data of the panel, one file for each module of the API. The screens import from
 * \`api/queries\`, which is this file. A hook goes in the file of its module; only a new module adds a line here.
 */
${exportedShared.length ? `export { ${exportedShared.join(', ')} } from './shared'\n` : ''}${Object.keys(modules).filter((n) => n !== 'shared').sort().map((n) => `export * from './${n}'`).join('\n')}
`)
console.log(Object.entries(modules).map(([n, own]) => `${own.length}\tweb/src/api/queries/${n}.ts`).join('\n'))
