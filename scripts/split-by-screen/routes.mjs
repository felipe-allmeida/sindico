// Takes each screen of the panel out of the list in web/src/app/routing/routes.tsx, as it is in a commit, and writes it
// beside its page, as web/src/pages/<screen>/<Page>.route.ts. routes.tsx finds these files by itself.
// The turn of each screen (order) is its place in the old list, in steps of 10, so the menu keeps its order.
// Usage: node scripts/split-by-screen/routes.mjs [commit with the old file, origin/main by default]
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { old, remove, root, write } from './lib.mjs'

const text = old('web/src/app/routing/routes.tsx')
const pages = Object.fromEntries([...text.matchAll(/^const (\w+) = screen\(\(\) => import\('\.\.\/\.\.\/pages\/([\w-]+)\/(\w+)'\), '(\w+)'\)/gm)].map((m) => [m[1], { folder: m[2], file: m[3], name: m[4] }]))
const start = text.indexOf('export const routes: readonly AppRoute[] = [')
if (start < 0) throw new Error('routes.tsx has no list of routes in this commit: it was already split.')
const body = text.slice(text.indexOf('\n', start) + 1, text.indexOf('\n]', start)).split('\n')

/** The properties of an object written on one line, cut at the commas that are not inside something. */
function properties(inner) {
  const parts = []
  let depth = 0, quote = '', from = 0
  for (let i = 0; i < inner.length; i++) {
    const c = inner[i]
    if (quote) { if (c === quote && inner[i - 1] !== '\\') quote = ''; continue }
    if (c === "'" || c === '"' || c === '`') quote = c
    else if ('({['.includes(c)) depth++
    else if (')}]'.includes(c)) depth--
    else if (c === ',' && depth === 0) { parts.push(inner.slice(from, i).trim()); from = i + 1 }
  }
  return [...parts, inner.slice(from).trim()].filter(Boolean)
}

for (const dir of readdirSync(join(root, 'web/src/pages'))) for (const file of readdirSync(join(root, 'web/src/pages', dir))) if (file.endsWith('.route.ts')) remove(`web/src/pages/${dir}/${file}`)
let comments = [], entry = [], order = 0
for (const line of body) {
  if (entry.length === 0 && line.trim().startsWith('//')) { comments.push(line.trim()); continue }
  entry.push(line.trim())
  const joined = entry.join(' ')
  if ((joined.match(/\{/g) ?? []).length !== (joined.match(/\}/g) ?? []).length) continue
  const props = properties(joined.replace(/^\{\s*/, '').replace(/\s*\},?$/, ''))
  const page = pages[props.find((p) => p.startsWith('page:'))?.slice(5).trim()]
  if (!page) throw new Error(`No screen found for the route: ${joined}`)
  order += 10
  const lines = props.flatMap((p) => p.startsWith('page:') ? [`page: screen(() => import('./${page.file}'), '${page.name}')`] : p.startsWith('path:') ? [p, `order: ${order}`] : [p])
  const usesPermission = /\bPermission\./.test(joined)
  write(`web/src/pages/${page.folder}/${page.file}.route.ts`, `${usesPermission ? "import { Permission } from '../../api/types'\n" : ''}import type { AppRoute } from '../../app/routing/route'
import { screen } from '../../app/routing/screen'

${comments.map((c) => c + '\n').join('')}/** The address of this screen in the panel${joined.includes('menu:') ? ' and its entry in the menu' : ''}. */
export const route: AppRoute = {
${lines.map((l) => `  ${l},`).join('\n')}
}
`)
  comments = []; entry = []
}
console.log(`${order / 10} routes`)
