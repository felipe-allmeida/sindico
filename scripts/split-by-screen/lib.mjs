// What the scripts of this folder share: reading a file as it is in a commit, and cutting a source file into its
// top-level declarations.
import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/** The root of the repository. */
export const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

/** The commit the old files are read from: the first argument of the script, or origin/main. */
export const from = process.argv.slice(2).find((arg) => !arg.startsWith('--')) ?? 'origin/main'

/** The text of a file as it is in the commit the script reads from. */
export function old(path) {
  try {
    return execFileSync('git', ['show', `${from}:${path}`], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] })
  } catch {
    throw new Error(`${path} does not exist in ${from}. Give the commit that still has the old files: node <script> <commit>`)
  }
}

/** Writes a file of the repository, creating its folder. */
export function write(path, text) {
  mkdirSync(dirname(join(root, path)), { recursive: true })
  writeFileSync(join(root, path), text)
}

/** Removes a file or a folder of the repository, when it is there. */
export const remove = (path) => rmSync(join(root, path), { recursive: true, force: true })

/** The code without what is inside quotes, so a word of a text is not taken for a name. */
export const bare = (code) => code.replace(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"/g, "''")

/** Whether the code names something: not as a property of something else, and not as an HTML tag. */
export const names = (code, name) => new RegExp(`(?<![\\w$])(?<![^.]\\.)${/^[a-z]/.test(name) ? '(?<!</?)' : ''}${name}\\b`).test(code)

/**
 * The top-level declarations of a TypeScript file, each with the comment right above it.
 * @returns the lines of the imports and, for each declaration, its name, whether it is exported and its text.
 */
export function declarations(text) {
  const lines = text.split('\n')
  let bodyStart = 0
  lines.forEach((line, i) => { if (/^import /.test(line)) bodyStart = i + 1 })
  const starts = []
  for (let i = bodyStart; i < lines.length; i++) {
    const m = lines[i].match(/^(export )?(?:async )?(?:function|const|type|interface) (\w+)/)
    if (!m) continue
    let s = i
    while (s > bodyStart && /^(\/\/|\/\*\*| \*)/.test(lines[s - 1])) s--
    starts.push({ name: m[2], exported: Boolean(m[1]), from: s })
  }
  return {
    imports: lines.slice(0, bodyStart),
    list: starts.map((d, k) => ({ ...d, text: lines.slice(d.from, k + 1 < starts.length ? starts[k + 1].from : lines.length).join('\n').trimEnd() })),
  }
}

/** The names a list of import lines brings from one module, such as './types'. */
export const imported = (imports, module) => imports.flatMap((line) => {
  const m = line.match(/^import (?:type )?\{([^}]*)\} from '([^']+)'/)
  return m && m[2] === module ? m[1].split(',').map((s) => s.trim()).filter(Boolean) : []
})

/** The code of a declaration without its comments. */
export const codeOf = (text) => bare(text.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''))
