// Mutation testing on the lines a change touched, like `--since` does for the API: node scripts/mutation-changed.mjs <base commit>
// The other results come from the incremental file, so the score is still the one of all the logic of the site.
import { execFileSync, spawnSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'
import { matchesGlob } from 'node:path'
import config from '../stryker.config.mjs'

const base = process.argv[2]
if (!base) throw new Error('Say which commit to compare with: node scripts/mutation-changed.mjs origin/main')

const included = config.mutate.filter((glob) => !glob.startsWith('!'))
const excluded = config.mutate.filter((glob) => glob.startsWith('!')).map((glob) => glob.slice(1))
const isMutated = (file) => included.some((glob) => matchesGlob(file, glob)) && !excluded.some((glob) => matchesGlob(file, glob))

const diff = execFileSync('git', ['diff', '--unified=0', '--no-color', '--no-ext-diff', '--diff-filter=d', '--relative', '--src-prefix=a/', '--dst-prefix=b/', `${base}...HEAD`, '--', 'src'],
  { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })

const ranges = []
let file = ''
for (const line of diff.split('\n')) {
  if (line.startsWith('+++ b/')) file = line.slice('+++ b/'.length).trim()
  const hunk = /^@@ -\S+ \+(\d+)(?:,(\d+))? @@/.exec(line)
  if (!hunk || !isMutated(file)) continue
  const start = Number(hunk[1])
  const count = Number(hunk[2] ?? 1)
  if (count > 0) ranges.push(`${file}:${start}-${start + count - 1}`)
}

console.log(ranges.length ? `Lines to test:\n${ranges.join('\n')}` : 'No logic of the site changed, so there is nothing to test.')
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `ranges=${ranges.join(',')}\n`)
else if (ranges.length) process.exit(spawnSync(`pnpm mutation --mutate "${ranges.join(',')}"`, { stdio: 'inherit', shell: true }).status ?? 1)
