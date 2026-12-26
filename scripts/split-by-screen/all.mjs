// Runs every script of this folder, in the order that works: the catalog comes after the routes and the samples, since
// each text goes to the file of the area whose code uses it.
// The catalog is written anew (--fresh), so what main changed or dropped does not stay behind.
// Usage: node scripts/split-by-screen/all.mjs [commit with the old files, origin/main by default]
import { execFileSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
for (const script of ['types', 'queries', 'routes', 'design', 'catalog', 'probes', 'errors']) {
  console.log(`\n${script}`)
  execFileSync(process.execPath, [join(here, `${script}.mjs`), ...process.argv.slice(2), '--fresh'], { stdio: 'inherit' })
}
