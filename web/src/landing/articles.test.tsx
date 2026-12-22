// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { articleListText, articleText, type ArticleBlock } from '../i18n/articles.pt-BR'
import { articles, publicPageAt, publicPages, publicPath, type ArticleId } from './pages'
import { renderLanding, renderLlms, renderNotFound, renderSitemap, structuredData } from './render'

const fonts = { heading: '/app/assets/heading.woff2', body: '/app/assets/body.woff2', faq: '/app/assets/landing-faq.js' }
const contact = { whatsApp: '5551000000000', meeting: '' }
const site = 'https://gestaointeligente.pampadevs.com'
const drawn = new Map(publicPages.map((page) => [page, renderLanding(fonts, page, contact)]))
const draw = (page: Parameters<typeof renderLanding>[1] & string) => drawn.get(page)!

const footer = (page: string) => page.match(/<footer\b[\s\S]*?<\/footer>/)?.[0] ?? ''
/** What a person reads on the page, without tags, styles and scripts. */
const visible = (page: string) => page.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, '')
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x27;/g, "'")
/** A text of an article as a person reads it, without the marks of links and bold. */
const plain = (text: string) => text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\*\*/g, '')
const texts = (block: ArticleBlock): string[] =>
  typeof block === 'string' ? [block] : 'list' in block ? block.list : [...block.columns, ...block.rows.flat()]
const everyText = (id: ArticleId) => {
  const { answer, sections } = articleText[id]
  return [answer, ...sections.flatMap(({ title, blocks }) => [title, ...blocks.flatMap(texts)])]
}

describe('articles that answer a question', () => {
  it('each one has its own address, title, snippet and heading', () => {
    expect(articles.map(publicPath)).toEqual([
      '/artigos/quanto-custa-sindico-profissional', '/artigos/obrigacoes-do-condominio-porto-alegre', '/artigos/reforma-em-apartamento-regras',
      '/artigos/como-trocar-de-sindico', '/artigos/sindico-morador-ou-profissional', '/artigos/assembleia-de-condominio-quorum', '/artigos/prestacao-de-contas-do-condominio',
      '/artigos/multa-por-barulho-no-condominio',
    ])
    for (const id of articles) {
      const page = draw(id)
      const { title, snippet, heading } = articleText[id]
      expect(page).toContain(`<title>${title}</title>`)
      expect(page).toContain(`<meta name="description" content="${snippet}" />`)
      expect(page).toContain(`<link rel="canonical" href="${site}${publicPath(id)}" />`)
      expect(page).toContain('<meta property="og:type" content="article" />')
      expect(page).toContain(`<meta property="og:image" content="${site}/og-image.png" />`)
      expect(page).toContain('<meta property="og:image:alt" content="Pampa Devs - Gestão Inteligente" />')
      expect(page.match(/<h1\b/g)).toHaveLength(1)
      expect(visible(page)).toContain(heading)
      expect(title.length, title).toBeLessThanOrEqual(65)
      expect(snippet.length, snippet).toBeLessThanOrEqual(160)
      expect(snippet.length, snippet).toBeGreaterThan(100)
    }
    expect(new Set(publicPages.map((page) => draw(page).match(/<title>([^<]+)</)?.[1])).size).toBe(publicPages.length)
  })

  it('the whole text is in the HTML, with the answer right after the heading', () => {
    for (const id of articles) {
      const page = visible(draw(id))
      for (const text of everyText(id)) expect(page).toContain(plain(text))
      expect(draw(id)).toMatch(/<\/h1><p\b/)
      expect(page.indexOf(plain(articleText[id].answer))).toBeLessThan(page.indexOf('Nesta página'))
      expect(page).not.toMatch(/\]\(|\*\*/)
    }
  })

  it('opens with the answer, never with what is not known', () => {
    for (const id of articles) for (const text of [articleText[id].answer, articleText[id].snippet]) expect(text).not.toMatch(/^Não/)
  })

  it('the list of parts leads to each part of the article', () => {
    for (const id of articles) {
      const ids = articleText[id].sections.map((section) => section.id)
      expect(new Set(ids).size).toBe(ids.length)
      for (const part of [...ids, 'sources']) {
        expect(draw(id)).toContain(`href="#${part}"`)
        expect(draw(id)).toContain(`id="${part}"`)
      }
    }
  })

  it('every link leaves for a whole address or for a page the site has', () => {
    for (const id of articles) {
      for (const href of everyText(id).flatMap((text) => Array.from(text.matchAll(/\]\(([^)]+)\)/g), (match) => match[1]!))) {
        if (!href.startsWith('https://')) expect(publicPageAt(href), href).not.toBeNull()
      }
      for (const { url } of articleText[id].sources) if (url) expect(url).toMatch(/^https:\/\//)
    }
  })

  it('each one leads to the page of what it talks about', () => {
    const main = (id: ArticleId) => draw(id).match(/<main\b[\s\S]*?<\/main>/)?.[0]
    expect(main('managerCost')).toContain('href="/sindicatura"')
    expect(main('obligations')).toContain('href="/sindicatura"')
    expect(main('obligations')).toContain('href="/para-condominios"')
    for (const id of ['replaceManager', 'managerKind'] as const) expect(main(id)).toContain('href="/sindicatura"')
    for (const id of ['renovation', 'managerKind', 'assembly', 'accounts', 'noiseFine'] as const) expect(main(id)).toContain('href="/para-condominios"')
  })

  it('tells search engines who wrote it, when the sources were checked and which they are', () => {
    for (const id of articles) {
      const graph = (structuredData(id, contact) as { '@graph': Record<string, unknown>[] })['@graph']
      expect(graph.map((node) => node['@type'])).toEqual(['Organization', 'WebSite', 'Article'])
      expect(graph[2]).toMatchObject({
        headline: articleText[id].heading, mainEntityOfPage: `${site}${publicPath(id)}`, inLanguage: 'pt-BR',
        author: { '@id': 'https://pampadevs.com/#organization' }, publisher: { '@id': 'https://pampadevs.com/#organization' },
        dateModified: articleText[id].checkedOn,
      })
    }
    // Written by hand when the text is checked again, never by the build.
    expect(visible(draw('obligations'))).toContain('Fontes conferidas em 22 de dezembro de 2026')
  })

  it('the pages for condominiums, the main page and the other articles lead to each one', () => {
    for (const id of articles) {
      const href = `href="${publicPath(id)}"`
      for (const from of ['home', 'condos', 'management'] as const) expect(footer(draw(from))).toContain(href)
      for (const other of articles) expect(footer(draw(other)).includes(href)).toBe(other !== id)
      expect(renderNotFound(fonts, contact)).toContain(href)
      expect(renderSitemap()).toContain(`<loc>${site}${publicPath(id)}</loc>`)
      expect(renderLlms(contact)).toContain(`${site}${publicPath(id)}`)
      expect(renderLlms(contact)).toContain(articleText[id].answer)
    }
  })

  it('the page for management companies does not lead to them, because they talk about hiring a manager', () => {
    for (const id of articles) expect(draw('companies')).not.toContain(publicPath(id))
  })

  it('no article gives a price of Pampa Devs', () => {
    for (const id of articles) for (const text of everyText(id)) if (text.includes('Pampa Devs')) expect(text).not.toContain('R$')
  })
})

describe('the list of articles', () => {
  it('shows every article once, with its name and what it answers', () => {
    const listed = articleListText.subjects.flatMap((subject) => subject.articles)
    expect([...listed].sort()).toEqual([...articles].sort())
    const page = draw('articleList')
    const main = page.match(/<main\b[\s\S]*?<\/main>/)![0]
    for (const id of articles) {
      expect(main.split(`href="${publicPath(id)}"`)).toHaveLength(2)
      expect(visible(main)).toContain(articleText[id].heading)
      expect(visible(main)).toContain(articleText[id].snippet)
    }
    expect(page.match(/<h1\b/g)).toHaveLength(1)
    expect(page).toContain(`<title>${articleListText.title}</title>`)
    expect(page).toContain(`<link rel="canonical" href="${site}/artigos" />`)
    expect(page).toContain('<meta property="og:type" content="website" />')
    expect(articleListText.snippet.length).toBeLessThanOrEqual(160)
  })

  it('each article has its own picture, in its card and at its top', () => {
    const pictures = (page: string) => [...page.matchAll(/<svg [^>]*viewBox="0 0 480 240"[\s\S]*?<\/svg>/g)].map(([svg]) => svg.replace(/ class="[^"]*"/g, ''))
    const listed = pictures(draw('articleList'))
    expect(new Set(listed).size).toBe(articles.length)
    for (const id of articles) {
      expect(pictures(draw(id))).toHaveLength(1)
      expect(listed).toContain(pictures(draw(id))[0])
    }
  })

  it('tells search engines the articles it lists', () => {
    const graph = (structuredData('articleList', contact) as { '@graph': Record<string, unknown>[] })['@graph']
    expect(graph[2]).toMatchObject({ '@type': 'CollectionPage', url: `${site}/artigos` })
    expect((graph[2]!.mainEntity as { itemListElement: unknown[] }).itemListElement).toHaveLength(articles.length)
  })

  it('is in the menu of every page but the one for management companies', () => {
    const header = (page: string) => page.match(/<header\b[\s\S]*?<\/header>/)?.[0] ?? ''
    for (const from of ['home', 'condos', 'management', ...articles] as const) expect(header(draw(from))).toContain('href="/artigos"')
    expect(header(renderNotFound(fonts, contact))).toContain('href="/artigos"')
    expect(draw('companies')).not.toContain('/artigos')
  })
})

describe('the addresses of the public pages in nginx', () => {
  const nginx = readFileSync('nginx.conf', 'utf8')
  /** An expression of nginx.conf, found by the text that comes right before it. */
  const expression = (before: RegExp) => new RegExp(before.exec(nginx)![1]!)
  const served = expression(/location ~ (\^\S+\)\$) \{\s+include/)
  const redirected = expression(/location ~ (\^\S+html\)\$) \{/)
  const withClarity = expression(/~(\^\S+) "'sha256-/)

  it('serves each page, sends its other forms to it and lets its script run', () => {
    for (const page of publicPages) {
      const path = publicPath(page)
      expect(withClarity.test(path), path).toBe(true)
      if (path === '/') continue
      expect(served.test(path), path).toBe(true)
      expect(redirected.test(`${path}/`), path).toBe(true)
      expect(redirected.test(`${path}.html`), path).toBe(true)
      expect(withClarity.test(`${path}.html`), path).toBe(true)
    }
    expect(served.test('/another-page')).toBe(false)
  })
})
