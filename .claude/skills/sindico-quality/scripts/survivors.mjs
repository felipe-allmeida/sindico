#!/usr/bin/env node
// Lists the mutants that survived (or had no test) in Stryker reports, grouped by file.
// Reads the mutation-testing-report-schema JSON written by both Stryker.NET and StrykerJS.
// Usage: node survivors.mjs [report.json ...]
// With no arguments it reads the newest Stryker.NET report and the StrykerJS report of web/.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '../../../..')

function defaultReports() {
  const reports = []
  const dotnetRuns = join(root, 'StrykerOutput')
  if (existsSync(dotnetRuns)) {
    const newest = readdirSync(dotnetRuns).sort().at(-1)
    const report = newest && join(dotnetRuns, newest, 'reports', 'mutation-report.json')
    if (report && existsSync(report)) reports.push(report)
  }
  const web = join(root, 'web', 'reports', 'mutation', 'mutation.json')
  if (existsSync(web)) reports.push(web)
  return reports
}

const reports = process.argv.length > 2 ? process.argv.slice(2) : defaultReports()
if (reports.length === 0) {
  console.error('No Stryker report found. Run `dotnet stryker` or `pnpm --dir web mutation` first.')
  process.exit(1)
}

// Paths in a report are absolute (Stryker.NET) or relative to the folder Stryker ran in (StrykerJS).
function locate(report, file) {
  if (isAbsolute(file)) return file
  for (let dir = dirname(resolve(report)); dir !== dirname(dir); dir = dirname(dir)) {
    if (existsSync(join(dir, file))) return join(dir, file)
  }
  return file
}

let total = 0
for (const report of reports) {
  const { files } = JSON.parse(readFileSync(report, 'utf8'))
  console.log(`# ${relative(root, report)}`)
  for (const [file, { source, mutants }] of Object.entries(files)) {
    const left = mutants.filter((m) => m.status === 'Survived' || m.status === 'NoCoverage')
    if (left.length === 0) continue
    const lines = source.split('\n')
    console.log(`\n## ${relative(root, locate(report, file))} (${left.length})`)
    for (const m of left.sort((a, b) => a.location.start.line - b.location.start.line)) {
      const line = m.location.start.line
      const code = (lines[line - 1] ?? '').trim()
      console.log(`- line ${line} [${m.status}] ${m.mutatorName}: \`${code}\` -> \`${m.replacement ?? '?'}\``)
    }
    total += left.length
  }
  console.log()
}
console.log(`${total} mutant(s) left alive.`)
