// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { renderLegal } from '../landing/render'
import { legalDocument, legalPages } from './legal'

const fonts = { heading: '/app/assets/heading.woff2', body: '/app/assets/body.woff2' }
const drawn = new Map<string, string>()
/** A legal page as the build writes it. Each one takes a while to draw, so a page asked for again is the one already drawn. */
function draw(page: (typeof legalPages)[number]): string {
  if (!drawn.has(page)) drawn.set(page, renderLegal(fonts, page))
  return drawn.get(page)!
}

describe('the pages of the legal texts', () => {
  it.each([['privacy', '/privacidade'], ['terms', '/termos']] as const)('writes a whole page for %s', (page, path) => {
    const html = draw(page)
    const document = legalDocument(page)

    expect(html).toContain(`<link rel="canonical" href="https://gestaointeligente.pampadevs.com${path}" />`)
    expect(html).toContain(`<meta property="og:url" content="https://gestaointeligente.pampadevs.com${path}" />`)
    expect(html).toMatch(new RegExp(`<h1[^>]*>${document.title}</h1>`))
    expect(html).toContain(`<title>${document.title} | Pampa Devs - Gestão Inteligente</title>`)
    expect(html).toContain(document.updated)
    expect(html).toContain('<meta name="description" content="')
  })

  it('keeps the section the Meta review links to', () => {
    expect(draw('privacy')).toContain('id="exclusao"')
  })

  it.each(legalPages)('runs no inline script on %s', (page) => {
    const html = draw(page)

    expect([...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>/g)]).toHaveLength(0)
    expect(html).not.toContain('clarity.ms')
  })

  it.each(legalPages)('lists every section of %s in the contents', (page) => {
    const html = draw(page)
    const sections = legalDocument(page).headings.filter(({ level }) => level === 2)

    expect(sections.length).toBeGreaterThan(5)
    for (const { id } of sections) expect(html).toContain(`href="#${id}"`)
  })

  it('marks each item of the lists of the text, which the theme of the site draws without marks', () => {
    expect(draw('privacy')).toMatch(/ul{[^}]*list-style:disc/)
  })
})
