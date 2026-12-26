// Splits src/Modules/Sindico.Building/BuildingErrors.cs and its translations, as they are in a commit, into one class
// of errors for each area of the module (PollErrors, NoticeErrors...), each with its own .resx, and points the code
// that uses an error at its new class. The codes of the errors do not change, so the API answers the same.
// An error goes to the area of the only files that use it; one that files of several areas use stays in BuildingErrors.
// Usage: node scripts/split-by-screen/errors.mjs [commit with the old files, origin/main by default]
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { old, root, write } from './lib.mjs'

const MODULE = 'src/Modules/Sindico.Building'
/** The area of a folder of endpoints. */
const areaOfFolder = { Areas: 'Area', Reservations: 'Reservation', Polls: 'Poll', Notices: 'Notice', Info: 'Info', Documents: 'Document', Obligations: 'Obligation', Profile: 'Obligation' }
/** The area of a file of Domain or Infrastructure, by how its name starts. The first that matches wins. */
const areaOfName = [
  ['AreaBooking', 'Area'], ['AreaPhoto', 'Area'], ['CommonArea', 'Area'], ['BuildingInfo', 'Info'], ['BuildingProfile', 'Obligation'], ['Obligation', 'Obligation'],
  ['Reminder', 'Obligation'], ['Document', 'Document'], ['Draw', 'Reservation'], ['Reservation', 'Reservation'], ['Booking', 'Reservation'], ['Notice', 'Notice'],
  ['Poll', 'Poll'], ['Ballot', 'Poll'],
]
/** What each class says about itself. */
const aboutOf = {
  Area: 'the common areas and their photos', Reservation: 'the bookings and the draws', Poll: 'the polls', Notice: 'the notices', Info: 'the information of the building',
  Document: 'the documents', Obligation: 'the deadlines of the building',
}

const walk = (dir) => readdirSync(join(root, dir)).flatMap((n) => (/^(bin|obj)$/.test(n) ? [] : statSync(join(root, dir, n)).isDirectory() ? walk(`${dir}/${n}`) : n.endsWith('.cs') ? [`${dir}/${n}`] : []))
function areaOf(path) {
  const folder = path.match(/\/Endpoints\/(\w+)\//)?.[1]
  if (folder) return areaOfFolder[folder] ?? 'Building'
  return areaOfName.find(([start]) => basename(path).startsWith(start))?.[1] ?? 'Building'
}

const source = old(`${MODULE}/BuildingErrors.cs`)
const fields = [...source.matchAll(/^ {4}public static readonly Error (\w+) = new\("([\w.]+)".*$/gm)].map((m) => ({ name: m[1], code: m[2], line: m[0] }))
const usedIn = Object.fromEntries(fields.map((f) => [f.name, new Set()]))
// The code may name an error by its old class or, once this script ran, by the class of an area.
const anyClass = new RegExp(`\\b(?:${['Building', ...new Set([...Object.values(areaOfFolder), ...areaOfName.map(([, area]) => area)])].join('|')})Errors\\.(\\w+)`, 'g')
for (const path of walk(MODULE)) {
  if (/Errors\.cs$/.test(path)) continue
  for (const m of readFileSync(join(root, path), 'utf8').matchAll(anyClass)) usedIn[m[1]]?.add(areaOf(path))
}
const classOf = Object.fromEntries(fields.map((f) => [f.name, `${usedIn[f.name].size === 1 ? [...usedIn[f.name]][0] : 'Building'}Errors`]))

const classes = {}
for (const f of fields) (classes[classOf[f.name]] ??= []).push(f)
for (const [name, own] of Object.entries(classes)) {
  const area = name.replace(/Errors$/, '')
  write(`${MODULE}/${name}.cs`, `using Sindico.Common.Results;

namespace Sindico.Building;

/// <summary>
///     Provides the errors of ${aboutOf[area] ?? 'more than one area of the module'}.
/// </summary>
/// <remarks>
///     The translations are in <c>Resources/${name}.pt-BR.resx</c>. An error of a new area goes in a class of its
///     own, with its own resource file, and <see cref="ErrorLocalizer" /> finds it.
/// </remarks>
public static class ${name}
{
${own.map((f) => f.line).join('\n')}
}
`)
}

const resx = old(`${MODULE}/Resources/BuildingErrors.pt-BR.resx`)
const head = resx.slice(0, resx.indexOf('  <data '))
const entries = [...resx.matchAll(/ {2}<data name="([^"]+)"[\s\S]*?<\/data>\n/g)]
const classOfCode = Object.fromEntries(fields.map((f) => [f.code, classOf[f.name]]))
for (const name of Object.keys(classes)) {
  write(`${MODULE}/Resources/${name}.pt-BR.resx`, head + entries.filter((e) => (classOfCode[e[1]] ?? 'BuildingErrors') === name).map((e) => e[0]).join('') + '</root>\n')
}

let changed = 0
for (const path of [...walk('src'), ...walk('tests')]) {
  const text = readFileSync(join(root, path), 'utf8')
  const next = text.replace(anyClass, (whole, name) => (classOf[name] ? `${classOf[name]}.${name}` : whole))
  if (next !== text) { writeFileSync(join(root, path), next); changed++ }
}
console.log(Object.entries(classes).map(([name, own]) => `${own.length}\t${name}`).join('\n') + `\n${changed} files now name the new classes`)
