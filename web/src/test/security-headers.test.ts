import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { renderLanding } from '../landing/render'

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

  it('authorizes the inline Clarity loader by its rendered hash', () => {
    const page = renderLanding({ heading: '/heading.woff2', body: '/body.woff2', faq: '/faq.js' })
    const loader = /<script type="text\/javascript">([^<]+clarity\.ms[^<]+)<\/script>/.exec(page)?.[1]
    expect(loader).toBeDefined()
    const hash = createHash('sha256').update(loader!).digest('base64')

    expect(allowed('script-src')).toContain('$clarity_script_sources')
    expect(read('nginx.conf')).toContain(`'sha256-${hash}'`)
  })

  it('allows the Clarity script on the panel and masks its body', () => {
    expect(read('nginx.conf')).toMatch(/^\s*\/app\/index\.html https:\/\/\*\.clarity\.ms;$/m)
    expect(read('index.html')).toContain('<body data-clarity-mask="true">')
  })
})
