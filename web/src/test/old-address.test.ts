import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { renderRobots } from '../landing/render'

const nginx = readFileSync(join(import.meta.dirname, '..', '..', 'nginx.conf'), 'utf8')

describe('the old address of the site', () => {
  it('sends every address on sindico.pampadevs.com to the same page on the address the landing pages publish', () => {
    const site = /Sitemap: (https:\/\/[^/]+)\//.exec(renderRobots())![1]!

    expect(site).toBe('https://gestaointeligente.pampadevs.com')
    const redirect = /if \(\$host = sindico\.pampadevs\.com\) \{\s+return 301 (\S+);\s+\}/.exec(nginx)?.[1]
    expect(redirect).toBe(`${site}$request_uri`)
  })
})
