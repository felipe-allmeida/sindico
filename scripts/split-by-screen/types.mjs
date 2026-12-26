// Splits web/src/api/types.ts, as it is in a commit, into one file of types for each module of the API, with an index
// that exports them all, so the code keeps importing from api/types.
// A type goes to the module of the hooks that use it. One that hooks of several modules use goes to the module named
// in `home` below or, when it is not there, to the shared file; one that no hook uses goes with the types that use it.
// Usage: node scripts/split-by-screen/types.mjs [commit with the old files, origin/main by default]
import { about, moduleOfHooks } from './modules.mjs'
import { codeOf, declarations, names, old, remove, write } from './lib.mjs'

/** Where a type lives when the hooks of more than one module use it, or none does. */
const home = {
  Role: 'people', ResidentKind: 'units', DayRange: 'shared', StoredFile: 'finance', Permission: 'account',
  Obligation: 'obligations', ObligationState: 'obligations', CatalogSource: 'obligations', Completion: 'obligations',
  BuildingDocument: 'documents', Me: 'account', Session: 'account', Member: 'people', EmployeeFunction: 'people', employeeFunctions: 'people',
}

const hooks = declarations(old('web/src/api/queries.ts')).list
const moduleOfHook = moduleOfHooks(hooks, codeOf, names)
const { imports, list } = declarations(old('web/src/api/types.ts'))
if (imports.length) throw new Error('types.ts has imports now: teach this script what to do with them.')
const header = old('web/src/api/types.ts').split('\n').slice(0, list[0].from).join('\n').trim()

const module = { ...home }
for (const d of list.filter((d) => !(d.name in module))) {
  const owners = new Set(hooks.filter((h) => names(codeOf(h.text), d.name)).map((h) => moduleOfHook[h.name]).filter((m) => m !== 'shared'))
  if (owners.size === 1) module[d.name] = [...owners][0]
  else if (owners.size > 1) module[d.name] = 'shared'
}
for (let changed = true; changed;) {
  changed = false
  for (const d of list.filter((d) => !(d.name in module))) {
    const users = list.filter((u) => u !== d && names(codeOf(u.text), d.name))
    if (users.length === 0 || users.some((u) => !(u.name in module))) continue
    const owners = new Set(users.map((u) => module[u.name]))
    module[d.name] = owners.size === 1 ? [...owners][0] : 'shared'
    changed = true
  }
}
for (const d of list) module[d.name] ??= 'shared'

const modules = {}
for (const d of list) (modules[module[d.name]] ??= []).push(d)
remove('web/src/api/types.ts')
remove('web/src/api/types')
for (const [name, own] of Object.entries(modules)) {
  const text = own.map((d) => d.text).join('\n\n')
  const code = codeOf(text)
  const others = {}
  for (const d of list) if (module[d.name] !== name && names(code, d.name)) (others[module[d.name]] ??= []).push(d.name)
  const lines = Object.keys(others).sort().map((m) => `import type { ${others[m].sort().join(', ')} } from './${m}'`)
  write(`web/src/api/types/${name}.ts`, `// ${(about[name] ?? `The types of ${name}.`)}\n${lines.join('\n')}${lines.length ? '\n\n' : ''}${text}\n`)
}
write('web/src/api/types/index.ts', `${header}
// One file for each module of the API, as in api/queries. A type goes in the file of its module; only a new module adds
// a line here.
${Object.keys(modules).sort().map((n) => `export * from './${n}'`).join('\n')}
`)
console.log(Object.entries(modules).map(([n, own]) => `${own.length}\tweb/src/api/types/${n}.ts\t${n === 'shared' ? own.map((d) => d.name).join(' ') : ''}`).join('\n'))
