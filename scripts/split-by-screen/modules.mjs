// Which module of the API an address belongs to. The hooks and the types of the site are split by these modules, and a
// screen that calls a new part of the API gets a line here only when its address starts in a way not listed yet.
// The first start that matches wins, so the longer ones come first.
export const moduleOfAddress = [
  ['/admin', 'admin'],
  ['/auth', 'account'],
  ['/me', 'account'],
  ['/dashboard', 'units'],
  ['/units', 'units'],
  ['/my/units', 'units'],
  ['/members', 'people'],
  ['/tickets', 'tickets'],
  ['/finance', 'finance'],
  ['/building/obligations', 'obligations'],
  ['/building/profile', 'obligations'],
  ['/building/onboarding', 'obligations'],
  ['/building/notices', 'notices'],
  ['/building/documents', 'documents'],
  ['/building/polls', 'polls'],
  ['/building/areas', 'areas'],
  ['/building/reservations', 'areas'],
  ['/building/draws', 'areas'],
  ['/building/info', 'info'],
  ['/conversations', 'conversations'],
  ['/service', 'service'],
  ['/audit', 'audit'],
]

/** What each file of hooks says at its top. */
export const about = {
  shared: 'What more than one module uses.',
  admin: 'The administrator of the service: the buildings, entering one and the simulated conversation.',
  account: 'Signing in and the account of the person: the ways in, the profile, the password and the remembered devices.',
  units: 'The units of the building: the map, the cards, one unit, creating them, the roster and who lives in each.',
  people: 'The members of the building and the directory of employees.',
  tickets: 'The requests: the list, one request, its messages and how the response commitment was kept.',
  finance: 'The accounts: statements, entries, receipts, hirings and the import of the bank statement.',
  obligations: 'The deadlines of the building: obligations, the catalog, what the building has and what was done.',
  polls: 'The polls of the building.',
  notices: 'The notices of the building.',
  documents: 'The documents of the building.',
  conversations: 'The conversations with the assistant.',
  areas: 'The common areas: their rules, photos and shifts, the bookings and the draws.',
  info: 'The information of the building that residents ask about.',
  service: 'The service of the management company: the contract, the brand, the visits and the surveys.',
  audit: 'The audit: what changed in the building and who opened personal data.',
}

/**
 * The module of every declaration of the old queries.ts: the one of the first address it calls, or, for what calls
 * none, the module of the hooks that use it (shared when they are of more than one) or, with no such hook, of what it uses.
 */
export function moduleOfHooks(list, codeOf, names) {
  const module = {}
  for (const d of list) {
    const address = codeOf(d.text) && d.text.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '').match(/['`](\/[a-z][^'`?$]*)/)?.[1]
    if (!address) continue
    const found = moduleOfAddress.find(([start]) => address === start || address.startsWith(start + '/'))
    if (!found) throw new Error(`${d.name} calls ${address}, which no line of modules.mjs places in a module. Add one.`)
    module[d.name] = found[1]
  }
  const usersOf = (d) => list.filter((u) => u !== d && names(codeOf(u.text), d.name))
  const settle = (near) => {
    for (let changed = true; changed;) {
      changed = false
      for (const d of list.filter((d) => !(d.name in module))) {
        const found = near(d)
        if (!found) continue
        const owners = new Set(found.map((u) => module[u.name]))
        module[d.name] = owners.size === 1 ? [...owners][0] : 'shared'
        changed = true
      }
    }
  }
  // A hook that calls no address itself, and that no other declaration uses, goes with the helpers it calls.
  settle((d) => {
    const helpers = list.filter((u) => u !== d && u.name in module && names(codeOf(d.text), u.name))
    return usersOf(d).length === 0 && helpers.length > 0 && helpers
  })
  // A helper goes with the hooks that use it, once all of them have a module.
  settle((d) => usersOf(d).length > 0 && usersOf(d).every((u) => u.name in module) && usersOf(d))
  for (const d of list) module[d.name] ??= 'shared'
  return module
}
