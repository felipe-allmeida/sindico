// Splits tests/Sindico.IntegrationTests/TenantIsolation/Probes.cs, as it is in a commit, into one set of probes for each
// area of the API, in TenantIsolation/Probes/<Area>Probes.cs. Probes.cs finds the sets by itself.
// Each "// Area" comment of the old list starts a set; the turn of each set (Order) is its place in the old list, in
// steps of 10, so the sweep sends the requests in the order it always did.
// Usage: node scripts/split-by-screen/probes.mjs [commit with the old file, origin/main by default]
import { old, remove, write } from './lib.mjs'

const DIR = 'tests/Sindico.IntegrationTests/TenantIsolation'
/** The class of each area, by the comment that starts it in the old list. */
const classOf = {
  'Audit': 'Audit', 'Building: areas': 'Area', 'Building: documents': 'Document', 'Building: information': 'Info', 'Building: notices': 'Notice',
  'Building: obligations': 'Obligation', 'Building: polls': 'Poll', 'Building: reservations and draws': 'Reservation', 'Conversations': 'Conversation',
  'Finance: entries and files': 'Entry', 'Finance: statements, summary and findings': 'Statement', 'Finance: hirings': 'Procurement', 'Identity': 'Identity',
  'Service: contract': 'Contract', 'Service: surveys': 'Survey', 'Service: visits': 'Visit', 'Service: brand on the report': 'Brand', 'Tickets': 'Ticket', 'Units': 'Unit',
}
/** The set that excuses a route with no probe, by how its address starts. */
const excusedIn = [['/up', 'Health'], ['/auth', 'Identity'], ['/condos', 'Identity'], ['/webhooks', 'Conversation'], ['/admin', 'Admin']]
/** What each set covers, for the summary of its class. */
const summaryOf = { Health: 'the health check', Admin: 'the administrator of the service' }

const lines = old(`${DIR}/Probes.cs`).split('\n')
const at = (text) => { const i = lines.findIndex((l) => l.includes(text)); if (i < 0) throw new Error(`Probes.cs has no "${text}" in this commit: it was already split.`); return i }
const sets = new Map()
const set = (name, title) => sets.get(name) ?? sets.set(name, { title, excused: [], probes: [], order: 0 }).get(name)

const excusedStart = at('Excused = new Dictionary<string, string>')
for (const line of lines.slice(excusedStart + 2, lines.indexOf('    };', excusedStart))) {
  const address = line.match(/\["\w+ (\/[^"]*)"\]/)?.[1]
  const found = excusedIn.find(([start]) => address === start || address?.startsWith(start + '/'))
  if (!found) throw new Error(`No set excuses this route; add how its address starts to excusedIn, in this script: ${line.trim()}`)
  set(found[1], summaryOf[found[1]]).excused.push(line)
}
let current = null, order = 0
const allStart = at('IReadOnlyList<Probe> All =')
for (const line of lines.slice(allStart + 2, lines.indexOf('    ];', allStart))) {
  const title = line.match(/^ {8}\/\/ (.+)$/)?.[1]
  if (title) {
    if (!classOf[title]) throw new Error(`No class for the area "${title}"; add it to classOf, in this script.`)
    current = set(classOf[title], title)
    current.title = title
    current.order = order += 10
  } else if (line.trim()) current.probes.push(line)
}

remove(`${DIR}/Probes`)
for (const [name, { title, excused, probes, order }] of sets) {
  const code = [...excused, ...probes].join('\n')
  const usings = [[/\bHttpStatusCode\b/, 'System.Net'], [/\bEncoding\b/, 'System.Text'], [/\bRosterSample\b/, 'Sindico.UnitTests.Support']].filter(([used]) => used.test(code)).map(([, ns]) => `using ${ns};\n`)
  const about = title ? (title.includes(':') ? `${title.split(': ')[1]} (${title.split(':')[0]})` : title[0].toLowerCase() + title.slice(1)) : name
  write(`${DIR}/Probes/${name}Probes.cs`, `${usings.join('')}${usings.length ? '\n' : ''}namespace Sindico.IntegrationTests.TenantIsolation;

/// <summary>
///     The requests of the tenant isolation sweep for ${about}.
/// </summary>
public sealed class ${name}Probes : ProbeSet
{
    public override int Order => ${order};
${excused.length ? `
    public override IReadOnlyDictionary<string, string> Excused { get; } = new Dictionary<string, string>
    {
${excused.join('\n')}
    };
` : ''}${probes.length ? `
    public override IReadOnlyList<Probe> Probes { get; } =
    [
${probes.join('\n')}
    ];
` : ''}}
`)
}
console.log(`${sets.size} sets, ${[...sets.values()].reduce((n, s) => n + s.probes.filter((l) => /^ {8}(Own|Foreign)\(/.test(l)).length, 0)} probes`)
