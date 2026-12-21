import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// The published site sends this policy; the development server does not, so a script it refuses fails only in production.
const root = join(import.meta.dirname, '..', '..')
const read = (...path: string[]) => readFileSync(join(root, ...path), 'utf8')
const policy = /Content-Security-Policy "([^"]+)"/.exec(read('security-headers.inc.template'))![1]!
const allowed = (directive: string) =>
  policy.split(';').map((part) => part.trim().split(' ')).find(([name]) => name === directive)!.slice(1)

describe('the content security policy', () => {
  it.each(['google', 'apple', 'facebook'])('lets the sign-in script of %s load', (provider) => {
    const source = /const source = '([^']+)'/.exec(read('src', 'lib', `${provider}.ts`))![1]!

    // An address that ends in a slash allows everything under it; one that does not allows only itself.
    expect(allowed('script-src').some((entry) => entry === source || (entry.endsWith('/') && source.startsWith(entry)))).toBe(true)
  })
})
