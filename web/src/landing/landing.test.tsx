// @vitest-environment node
import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { publicPageAt, type LandingPageId } from './pages'
import { productFeatures } from './product/features'
import { brandFiles, renderLanding, renderLlms, renderNotFound, renderRobots, renderSitemap, structuredData } from './render'

const fonts = { heading: '/app/assets/heading.woff2', body: '/app/assets/body.woff2', faq: '/app/assets/landing-faq.js' }
/** How people reach the team in a test: a WhatsApp number and, when given, a meeting address. */
const contact = (whatsApp: string, meeting = '') => ({ whatsApp, meeting })
const drawn = new Map<string, string>()
/** A page as the build writes it. Each one takes a while to draw, so a page asked for again is the one already drawn. */
function draw(page: LandingPageId, ways: ReturnType<typeof contact>): string {
  const key = [page, ways.whatsApp, ways.meeting].join()
  if (!drawn.has(key)) drawn.set(key, renderLanding(fonts, page, ways))
  return drawn.get(key)!
}
/** The page of the management service, drawn as the page that used to sit at the root. */
const management = (whatsApp: string): string => draw('management', contact(whatsApp))

describe('page of the management service', () => {
  it('is a whole page in Portuguese with inlined styles and scripts for the header and FAQ', () => {
    const page = management('5551000000000')

    expect(page).toMatch(/^<!doctype html>/)
    expect(page).toContain('<html lang="pt-BR" data-theme="light">')
    expect(page).toContain('<title>Síndico profissional em Porto Alegre e região | Pampa Devs</title>')
    expect(page).toMatch(/<h1[^>]*>Sindicatura profissional para condomínios em Porto Alegre e região<\/h1>/)
    expect(page).toMatch(/<p[^>]*>Conselho e moradores acompanham chamados, despesas e prazos pelo celular\. Uma assistente com IA tira dúvidas pelo WhatsApp\.<\/p>/)
    expect(page).toContain('Nossos síndicos profissionais cuidam das despesas, da manutenção e dos chamados de condomínios em Porto Alegre e região.')
    // The structured data is a script tag too, but a browser does not run it.
    expect(page.match(/<script[^>]*>/g)).toEqual([
      '<script type="text/javascript">',
      '<script src="/app/theme.js" data-landing-theme="light">',
      '<script type="application/ld+json">',
      '<script type="module" src="/app/assets/landing-faq.js">',
    ])
    expect(page).not.toContain('Tema escuro')
    expect(page).toContain('--mui-palette-primary-main')
    expect(page).toContain('url(/app/assets/heading.woff2)')
    expect(page).toContain('scroll-behavior:smooth')
  })

  it('offers sign-in and, beside it, the contact in the header', () => {
    const header = (page: string) => page.match(/<header\b[^>]*>[\s\S]*?<\/header>/)?.[0]
    expect(header(management(''))).toMatch(/^<header\b[^>]* data-landing-header="true"/)
    expect(header(management(''))).toMatch(/<a\b[^>]* href="\/app\/"[^>]*>Entrar<\/a><details/)
    expect(header(management('5551000000000'))).toMatch(/>Entrar<\/a><a\b[^>]* href="https:\/\/wa\.me\/[^>]*>Pedir proposta<\/a><details/)
    // The product of these pages takes the room of the button.
    expect(header(draw('companies', contact('5551000000000')))).not.toContain('wa.me')
  })

  it('uses the WhatsApp icon and contact link on all proposal buttons', () => {
    const page = management('5551000000000').replace(/<header\b[\s\S]*?<\/header>/, '')
    const contactUrl = `https://wa.me/5551000000000?text=${encodeURIComponent('Olá! Quero saber mais sobre o serviço de sindicatura.')}`

    const proposalLinks = (page.match(/<a\b[^>]*>[\s\S]*?<\/a>/g) ?? []).filter((link) => link.endsWith('Pedir proposta</a>'))
    expect(proposalLinks).toHaveLength(2)
    for (const link of proposalLinks) {
      expect(link).toContain(`href="${contactUrl}"`)
      expect(link).toMatch(/<svg\b[^>]*data-testid="WhatsAppIcon"/)
    }
    const hiring = page.match(/<section\b[^>]* id="how-to-hire"[^>]*>[\s\S]*?<\/section>/)?.[0]
    const footer = page.match(/<footer\b[^>]*>[\s\S]*?<\/footer>/)?.[0]
    expect(hiring).toContain(proposalLinks[0])
    expect(footer).toContain(proposalLinks[1])
    expect(page).toMatch(/<a\b(?=[^>]*aria-label="Conversar pelo WhatsApp")[^>]*href="https:\/\/wa\.me\//)
    expect(page).toContain('background-color:var(--mui-palette-whatsapp-main)')
    expect(page).toMatch(/--mui-palette-whatsapp-contrastText:\s*#ffffff/i)
  })

  it('lays out the commercial sections in order and renders the FAQ as MUI accordions', () => {
    const page = management('')
    const sectionIds = Array.from(page.matchAll(/<section\b[^>]* id="([^"]+)"/g), (match) => match[1])
    expect(sectionIds).toEqual(['how-it-works', 'services', 'whatsapp', 'on-your-phone', 'how-to-hire', 'faq'])
    expect(page).toContain('href="#how-to-hire"')
    const hiring = page.match(/<section\b[^>]* id="how-to-hire"[^>]*>[\s\S]*?<\/section>/)?.[0]
    expect(hiring).toMatch(/<ol\b[\s\S]*Primeira conversa[\s\S]*Contratação e transição[\s\S]*<\/ol>/)
    const faq = page.match(/<section\b[^>]* id="faq"[^>]*>[\s\S]*?<\/section>/)?.[0]
    expect(faq).toContain('id="landing-faq-accordions"')
    expect(faq?.match(/aria-expanded="false"/g)).toHaveLength(7)
    expect(faq).toMatch(/<h3[^>]*><button\b[^>]*aria-controls="landing-faq-1-panel"[^>]*>[\s\S]*?O morador precisa instalar aplicativo\?/)
    expect(faq).toMatch(/id="landing-faq-1-panel"[^>]*role="region"/)
  })

  it('says who provides the service, with the CNPJ and the region served', () => {
    const page = management('')
    const footer = page.match(/<footer\b[^>]*>[\s\S]*?<\/footer>/)?.[0]
    expect(footer).toContain('A sindicatura é um serviço da Pampa Devs (CNPJ 61.102.377/0001-46), em Porto Alegre e região metropolitana.')
  })

  it('serves the main links inside a native mobile menu', () => {
    const page = management('')
    const menu = page.match(/<details\b[^>]* data-landing-menu="true"[^>]*>[\s\S]*?<\/details>/)?.[0]
    expect(menu).toMatch(/<summary\b[^>]* aria-controls="landing-mobile-navigation"[^>]*>/)
    for (const href of ['#how-it-works', '#how-to-hire', '#services', '#whatsapp', '#faq']) {
      expect(menu).toContain('href="' + href + '"')
    }
  })

  it('shows six service cards and illustrates what residents can follow on their phones', () => {
    const page = management('')
    const serviceSection = page.match(/<section\b[^>]* id="services"[^>]*>[\s\S]*?(?=<section\b[^>]* id="whatsapp")/)?.[0]
    expect(serviceSection?.match(/<h3\b/g)).toHaveLength(6)
    expect(serviceSection).toContain('Visitas ao condomínio')
    expect(serviceSection).toContain('Avisos aos moradores')
    expect(serviceSection).toContain('O que continua com a administradora')
    const residentSection = page.match(/<section\b[^>]* id="on-your-phone"[^>]*>[\s\S]*?(?=<section\b[^>]* id="how-to-hire")/)?.[0]
    const [preview, benefits] = residentSection?.split('</figure>') ?? []
    const benefitLists = benefits?.match(/<ul\b[\s\S]*?<\/ul>/g) ?? []
    expect(benefitLists.map((list) => list.match(/<li\b/g)?.length)).toEqual([3, 4])
    const featuredHeadings = Array.from(benefitLists[0]?.matchAll(/<h3[^>]*>([^<]+)<\/h3>/g) ?? [], (match) => match[1])
    expect(featuredHeadings).toEqual(['Chamados com prazo', 'Contas com comprovante', 'Compromissos do mês'])
    expect(preview).toContain('Ilustração do painel com dados fictícios.')
    const exampleCards = preview?.match(/<figure\b[\s\S]*/)?.[0].match(/<section\b[\s\S]*?<\/section>/g) ?? []
    expect(exampleCards).toHaveLength(3)
    expect(exampleCards.map((card) => card.match(/<li\b/g)?.length)).toEqual([1, 1, 1])
    expect(exampleCards[0]).toMatch(/Portão da garagem[\s\S]*?Respondido no prazo[\s\S]*?Protocolo 1042/)
    expect(exampleCards[1]).toMatch(/Manutenção do elevador[\s\S]*?Com comprovante/)
    expect(exampleCards[2]).toMatch(/Relatório de novembro[\s\S]*?Disponível/)
  })

  it('cycles each resident preview card in sync with its featured benefit', () => {
    const page = management('')
    const rules = [...page.matchAll(/\[data-resident-overview-playing\]\s+\.[\w-]+\s*>\s*\.MuiCard-root(?::nth-of-type\((\d+)\))?\{[^}]*?;animation:([\w-]+) [^}]*? infinite backwards;/g)]
    const preview = rules.filter((rule) => rule[1]).map((rule) => rule[2])
    const benefits = rules.filter((rule) => !rule[1]).map((rule) => rule[2])

    expect(new Set(preview).size).toBe(3)
    expect(benefits).toEqual(preview)
    for (const animation of preview) {
      const frames = page.match(new RegExp(`@keyframes ${animation}\\{([^}]+\\}[^}]+\\})`))?.[1]
      expect(frames).toMatch(/border-color:var\(--mui-palette-divider\);[^}]*box-shadow:none;/)
      expect(frames).toMatch(/border-color:var\(--mui-palette-primary-main\);[^}]*box-shadow:[^;]*var\(--mui-palette-primary-main\)/)
    }
  })

  it('renders the two WhatsApp conversations in their initial state', () => {
    const page = management('')
    const whatsapp = page.match(/<section\b[^>]* id="whatsapp"[^>]*>[\s\S]*?<\/section>/)?.[0]

    expect(whatsapp).toContain('Como é a conversa no WhatsApp')
    const lightChats = whatsapp?.match(/<div\b[^>]* id="landing-whatsapp-examples"[^>]*><div\b[^>]* data-theme="light"[^>]*>([\s\S]*)<\/div><\/div>/)?.[1]
    expect(lightChats?.match(/<figure\b/g)).toHaveLength(2)
    expect(lightChats?.match(/Assistente do Condomínio/g)).toHaveLength(2)
    const avatars = [...(lightChats?.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g) ?? [])]
    expect(avatars.map((avatar) => avatar[1])).toEqual(Array(2).fill(`${import.meta.env.BASE_URL}apple-touch-icon.png`))
    expect(whatsapp).toContain('Chamado aberto. Protocolo: <b>1042</b>.')
    expect(whatsapp).toContain('Posso fazer obra no apartamento no sábado?')
    expect(whatsapp).not.toMatch(/<(?:input|button|form)\b/)
    expect(whatsapp).toMatch(/<div\b[^>]*aria-hidden="true"[^>]*><p[^>]*>documento do regimento<\/p>/)
    expect(whatsapp).toMatch(/<div\b[^>]*aria-hidden="true"[^>]*><p[^>]*>Assistente virtual<\/p><p[^>]*>A equipe respondeu o seu chamado/)
    expect(whatsapp).toContain('Regimento interno.pdf')
  })

  it('does not render contact links without a number', () => {
    const page = management('')

    expect(page).not.toContain('wa.me')
    expect(page).not.toContain('Pedir proposta')
  })
})

describe('what search engines and AI assistants read', () => {
  it('the page carries the service and its frequent questions as schema.org data', () => {
    const page = management('5551000000000')
    const json = page.match(/<script type="application\/ld\+json">(.*?)<\/script>/)?.[1] ?? ''
    const data = JSON.parse(json) as { '@graph': { '@type': string; mainEntity?: { name: string }[] }[] }

    expect(data['@graph'].map((node) => node['@type'])).toEqual(['Organization', 'WebSite', 'Service', 'FAQPage'])
    expect(data['@graph'][3]?.mainEntity?.map((q) => q.name)).toContain('O morador precisa instalar aplicativo?')
    // The same questions are on the page, as search engines require.
    expect(page).toContain('O morador precisa instalar aplicativo?')
  })

  it('the company and the region served are in the structured data, and the service points at the company', () => {
    const data = structuredData('management', contact('')) as { '@graph': Record<string, unknown>[] }
    const [organization, website, service] = data['@graph']

    expect(organization).toMatchObject({ '@id': 'https://pampadevs.com/#organization', name: 'Pampa Devs', taxID: '61.102.377/0001-46', logo: 'https://gestaointeligente.pampadevs.com/apple-touch-icon.png',
      address: { '@type': 'PostalAddress', addressLocality: 'Porto Alegre', addressRegion: 'RS', addressCountry: 'BR' },
    })
    expect(website).toMatchObject({ url: 'https://gestaointeligente.pampadevs.com/', inLanguage: 'pt-BR', publisher: { '@id': 'https://pampadevs.com/#organization' } })
    expect(service).toMatchObject({
      provider: { '@id': 'https://pampadevs.com/#organization' },
      areaServed: [{ '@type': 'City', name: 'Porto Alegre' }, { '@type': 'AdministrativeArea', name: 'Região Metropolitana de Porto Alegre' }],
    })
    expect(service).not.toHaveProperty('availableChannel')
  })

  it('a shared link shows the picture of the service, and the browser tab shows its icon', () => {
    const page = management('')

    expect(page).toContain('<meta property="og:site_name" content="Pampa Devs - Gestão Inteligente" />')
    expect(page).toContain('<meta property="og:image" content="https://gestaointeligente.pampadevs.com/og-image-sindicatura.png" />')
    expect(page).toContain('<meta property="og:image:width" content="1200" />')
    expect(page).toContain('<meta property="og:image:height" content="630" />')
    expect(page).toContain('<meta name="twitter:card" content="summary_large_image" />')
    expect(page).toContain('<link rel="icon" href="/favicon.svg" type="image/svg+xml" />')
    expect(page).toContain('<link rel="apple-touch-icon" href="/apple-touch-icon.png" />')
    // The build copies these files to the root; each one exists in the public folder of the panel.
    expect(brandFiles).toEqual([
      'favicon.ico', 'favicon.svg', 'apple-touch-icon.png',
      'og-image.png', 'og-image-para-empresas-de-sindico.png', 'og-image-para-condominios.png', 'og-image-sindicatura.png',
    ])
    for (const name of brandFiles) expect(existsSync(`public/${name}`), name).toBe(true)
  })

  it('llms.txt tells the product, each audience and the service in Markdown, with the ways to talk and to sign in', () => {
    const text = renderLlms(contact('5551000000000', 'https://agenda.exemplo.test/reuniao'))

    expect(text).toMatch(/^# Pampa Devs - Gestão Inteligente\n\n> Cada prédio ganha um WhatsApp com uma assistente/)
    expect(text).toContain('Gestão Inteligente é um produto da Pampa Devs (CNPJ 61.102.377/0001-46), de Porto Alegre.')
    expect(text).toContain('## Para Síndico\n\n[https://gestaointeligente.pampadevs.com/para-empresas-de-sindico]')
    expect(text).toContain('1. **Conversa ou reunião**')
    expect(text).toMatch(/## O que o produto faz\n\n### O morador resolve no WhatsApp\. A equipe acompanha no site\.\n\n[^\n]+\n\n- Responde pela convenção/)
    expect(text).toContain('## Para Condomínio\n\n[https://gestaointeligente.pampadevs.com/para-condominios]')
    expect(text).toContain('## Sindicatura profissional\n\n[https://gestaointeligente.pampadevs.com/sindicatura]')
    expect(text).toContain('A sindicatura é um serviço da Pampa Devs (CNPJ 61.102.377/0001-46), em Porto Alegre e região metropolitana.')
    expect(text).toContain('#### Quanto custa o serviço?')
    expect(text).toContain('4. **Contratação e transição**')
    expect(text).toContain('### O que nosso síndico faz')
    expect(text).toContain('- **Morador:** Posso fazer obra no apartamento no sábado?')
    expect(text).toContain('](https://wa.me/5551000000000?text=')
    expect(text).toContain('- [Agendar uma reunião](https://agenda.exemplo.test/reuniao)')
    expect(text).toContain('[Entrar no painel](https://gestaointeligente.pampadevs.com/app/)')
  })

  it('llms.txt leaves out the meeting while there is no address', () => {
    expect(renderLlms(contact('5551000000000'))).not.toContain('Agendar uma reunião')
  })

  it('robots.txt keeps the panel private but its built files, and points at the sitemap, which lists every page', () => {
    expect(renderRobots()).toBe('User-agent: *\nAllow: /app/assets/\nDisallow: /app/\n\nSitemap: https://gestaointeligente.pampadevs.com/sitemap.xml\n')
    expect(Array.from(renderSitemap().matchAll(/<loc>([^<]+)<\/loc>/g), (m) => m[1])).toEqual([
      'https://gestaointeligente.pampadevs.com/',
      'https://gestaointeligente.pampadevs.com/para-empresas-de-sindico',
      'https://gestaointeligente.pampadevs.com/para-condominios',
      'https://gestaointeligente.pampadevs.com/sindicatura',
      'https://gestaointeligente.pampadevs.com/artigos',
      'https://gestaointeligente.pampadevs.com/artigos/quanto-custa-sindico-profissional',
      'https://gestaointeligente.pampadevs.com/artigos/obrigacoes-do-condominio-porto-alegre',
      'https://gestaointeligente.pampadevs.com/artigos/reforma-em-apartamento-regras',
      'https://gestaointeligente.pampadevs.com/artigos/como-trocar-de-sindico',
      'https://gestaointeligente.pampadevs.com/artigos/sindico-morador-ou-profissional',
      'https://gestaointeligente.pampadevs.com/artigos/assembleia-de-condominio-quorum',
      'https://gestaointeligente.pampadevs.com/artigos/prestacao-de-contas-do-condominio',
      'https://gestaointeligente.pampadevs.com/artigos/multa-por-barulho-no-condominio',
      'https://gestaointeligente.pampadevs.com/privacidade',
      'https://gestaointeligente.pampadevs.com/termos',
    ])
  })
})

describe('pages by audience', () => {
  const pages = ['home', 'companies', 'condos', 'management'] as const
  const h1 = (page: string) => page.match(/<h1[^>]*>([\s\S]+?)<\/h1>/)?.[1]?.replace(/<[^>]+>/g, '')
  const canonical = (page: string) => page.match(/<link rel="canonical" href="([^"]+)"/)?.[1]
  const sectionIds = (page: string) => Array.from(page.matchAll(/<section\b[^>]* id="([^"]+)"/g), (match) => match[1])
  const section = (page: string, id: string) => page.match(new RegExp(`<section\\b[^>]* id="${id}"[^>]*>[\\s\\S]*?(?=<section\\b[^>]* id=|<footer)`))?.[0]
  const text = (page: string) => page.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ')

  it('each page has its own heading, title and address', () => {
    const drawn = pages.map((page) => draw(page, contact('')))

    expect(drawn.map(h1)).toEqual([
      'O atendimento do condomínio no WhatsApp. A assistente responde, reserva e abre chamados.',
      'Atenda mais condomínios sem aumentar a equipe',
      'O atendimento do seu condomínio no WhatsApp, a qualquer hora',
      'Sindicatura profissional para condomínios em Porto Alegre e região',
    ])
    expect(drawn.map(canonical)).toEqual([
      'https://gestaointeligente.pampadevs.com/',
      'https://gestaointeligente.pampadevs.com/para-empresas-de-sindico',
      'https://gestaointeligente.pampadevs.com/para-condominios',
      'https://gestaointeligente.pampadevs.com/sindicatura',
    ])
    expect(new Set(drawn.map((page) => page.match(/<title>([^<]+)<\/title>/)?.[1])).size).toBe(4)
    expect(new Set(drawn.map((page) => page.match(/<meta property="og:image" content="([^"]+)"/)?.[1])).size).toBe(4)
  })

  it('search results show the title and the description of each page without cutting them', () => {
    for (const page of pages) {
      const drawn = draw(page, contact(''))
      const title = drawn.match(/<title>([^<]+)<\/title>/)?.[1] ?? ''
      const description = drawn.match(/<meta name="description" content="([^"]+)"/)?.[1] ?? ''
      expect(title.length, title).toBeLessThanOrEqual(65)
      expect(description.length, description).toBeLessThanOrEqual(160)
      expect(description.length, description).toBeGreaterThan(100)
    }
  })

  it('the text of each window of the product is in the page, for whoever does not open it', () => {
    const page = draw('home', contact(''))
    for (const { lead, points, highlight } of productFeatures()) {
      expect(text(page)).toContain(lead)
      for (const point of points) expect(text(page)).toContain(point)
      expect(text(page)).toContain(highlight.text)
    }
  })

  it('an address the site does not have shows a page that leads to the others and that search engines do not keep', () => {
    const page = renderNotFound({ heading: '/app/assets/heading.woff2', body: '/app/assets/body.woff2' }, contact(''))

    expect(page).toContain('<meta name="robots" content="noindex" />')
    expect(page).toContain('<title>Página não encontrada | Pampa Devs - Gestão Inteligente</title>')
    expect(h1(page)).toBe('Esta página não existe')
    for (const path of ['/', '/para-empresas-de-sindico', '/para-condominios', '/sindicatura']) expect(page).toContain(`href="${path}"`)
    expect(page).not.toContain('<link rel="canonical"')
  })

  it('the main page leads each audience to its page', () => {
    const page = draw('home', contact(''))

    expect(sectionIds(page)).toEqual(['product', 'for-whom', 'connections', 'faq'])
    expect(section(page, 'product')?.match(/<h3\b/g)).toHaveLength(7)
    const forWhom = section(page, 'for-whom')
    expect(forWhom).toMatch(/Para Síndico[\s\S]*Para empresas de síndico profissional[\s\S]*href="\/para-empresas-de-sindico"/)
    expect(forWhom).toMatch(/Para Condomínio[\s\S]*href="\/para-condominios"/)
    expect(page).toContain('Gestão Inteligente é um produto da Pampa Devs (CNPJ 61.102.377/0001-46), de Porto Alegre.')
  })

  it('the main page points at the management service only in its footer', () => {
    const page = draw('home', contact(''))
    const footer = page.match(/<footer\b[^>]*>[\s\S]*?<\/footer>/)?.[0] ?? ''

    expect(footer).toMatch(/href="\/sindicatura"[^>]*>Sindicatura profissional</)
    expect(page.replace(footer, '')).not.toContain('href="/sindicatura"')
  })

  it('the header names the service on every page, and the product on the page of each one', () => {
    const header = (page: (typeof pages)[number]) => text(draw(page, contact('')).match(/<header\b[\s\S]*?<\/header>/)?.[0] ?? '')

    for (const page of pages) expect(header(page)).toMatch(/Pampa Devs\s+Gestão Inteligente/)
    expect(header('home')).toMatch(/Para Síndico\s+Para Condomínio/)
    expect(header('companies')).toMatch(/Gestão Inteligente\s+Para Síndico/)
    expect(header('condos')).toMatch(/Gestão Inteligente\s+Para Condomínio/)
    expect(header('management')).not.toMatch(/Para (Síndico|Condomínio)/)
  })

  it('the title and the structured data of each page name the product it offers', () => {
    const title = (page: (typeof pages)[number]) => draw(page, contact('')).match(/<title>([^<]+)<\/title>/)?.[1]
    const offer = (page: (typeof pages)[number]) => (structuredData(page, contact('')) as { '@graph': { name?: string }[] })['@graph'][2]?.name

    expect(pages.map(title)).toEqual([
      'Condomínio no WhatsApp | Pampa Devs - Gestão Inteligente',
      'Para Síndico profissional | Pampa Devs - Gestão Inteligente',
      'Para Condomínio pelo WhatsApp | Pampa Devs - Gestão Inteligente',
      'Síndico profissional em Porto Alegre e região | Pampa Devs',
    ])
    expect(pages.map(offer)).toEqual([
      'Pampa Devs - Gestão Inteligente',
      'Pampa Devs - Gestão Inteligente Para Síndico',
      'Pampa Devs - Gestão Inteligente Para Condomínio',
      'Sindicatura profissional',
    ])
  })

  it('the page for management companies offers the pilot and the panel of the team', () => {
    const page = draw('companies', contact('5551000000000'))

    expect(sectionIds(page)).toEqual(['product', 'night', 'pilot', 'faq'])
    expect(page).toContain('Piloto em até 3 prédios')
    expect(section(page, 'pilot')).toMatch(/<ol\b[\s\S]*Conversa ou reunião[\s\S]*Depois do piloto[\s\S]*<\/ol>/)
    expect(section(page, 'pilot')).toContain('com desconto conforme o tamanho da carteira')
    expect(section(page, 'product')).toMatch(/Posso fazer obra no sábado\?[\s\S]*Edifício Jacarandá[\s\S]*Edifício Ipê[\s\S]*Residencial Aroeira[\s\S]*Sua logo aqui/)
    expect(section(page, 'night')).toMatch(/21:30[\s\S]*Tem cheiro de gás na garagem[\s\S]*193[\s\S]*08:00[\s\S]*Sua equipe abre o painel/)
    const message = encodeURIComponent('Olá! Tenho uma empresa de síndico profissional e quero saber do piloto da Gestão Inteligente.')
    expect(page).toContain(`href="https://wa.me/5551000000000?text=${message}"`)
  })

  it('nothing on the page for management companies offers the management service', () => {
    const page = draw('companies', contact('5551000000000', 'https://agenda.exemplo.test/reuniao'))
    const visible = text(page)
    const data = page.match(/<script type="application\/ld\+json">(.*?)<\/script>/)?.[1] ?? ''

    for (const words of [/sindicatura/i, /nossos síndicos/i, /síndico profissional em/i, /proposta/i, /contrat[ae] (o|um) síndico/i]) {
      expect(visible).not.toMatch(words)
      expect(data).not.toMatch(words)
    }
    expect(page).not.toContain('href="/sindicatura"')
    expect(page).not.toContain('href="/para-condominios"')
    expect(page).not.toContain('Porto Alegre e região metropolitana')
  })

  it('the page for condominiums offers the tool alone and points at the management service as the other way', () => {
    const page = draw('condos', contact(''))

    expect(sectionIds(page)).toEqual(['for-whom', 'product', 'decision', 'how-to-hire', 'faq'])
    expect(section(page, 'for-whom')).toMatch(/Síndico morador[\s\S]*Conselho[\s\S]*Administração/)
    expect(section(page, 'how-to-hire')).toMatch(/A ferramenta para o seu prédio[\s\S]*A ferramenta com síndico profissional[\s\S]*href="\/sindicatura"/)
    expect(section(page, 'faq')).toContain('Precisamos trocar de síndico para usar?')
    expect(section(page, 'product')).toMatch(/118 de 132[\s\S]*Qual unidade, só vê quem registra as contas[\s\S]*Saldo das contas/)
    expect(section(page, 'decision')).toMatch(/O que muda[\s\S]*Um WhatsApp do prédio[\s\S]*O que continua igual[\s\S]*Boletos e pagamentos/)
    expect(section(page, 'how-to-hire')).toMatch(/<ol\b[\s\S]*Primeira conversa[\s\S]*Moradores no WhatsApp[\s\S]*<\/ol>/)
  })

  it('each audience opens with its own drawing, and only it carries the parts the browser draws again', () => {
    const [companies, condos] = [draw('companies', contact('')), draw('condos', contact(''))]

    expect(companies).toContain('data-hero-scene="portfolio"')
    expect(companies).toMatch(/id="landing-panel-tour"[\s\S]*Chamados[\s\S]*Conversas[\s\S]*Prazos[\s\S]*dados fictícios/)
    expect(companies).not.toContain('id="landing-accounts"')
    expect(condos).toContain('data-hero-scene="building"')
    expect(condos).toContain('id="landing-accounts"')
    expect(condos).not.toContain('id="landing-panel-tour"')
    expect(condos).not.toContain('Edifício Ipê')
  })

  it('each link of the menu leads to a part of its page', () => {
    for (const id of ['companies', 'condos'] as const) {
      const page = draw(id, contact(''))
      const links = Array.from(page.matchAll(/href="#([^"]+)"/g), (match) => match[1])
      expect(links.length).toBeGreaterThan(3)
      for (const link of links) expect(page).toContain(`id="${link}"`)
    }
  })

  it('the main page shows what the product joins, and the page of the service does not', () => {
    const map = text(section(draw('home', contact('')), 'connections') ?? '')
    for (const piece of ['Morador', 'Posso fazer obra no sábado?', 'Chamado aberto', 'WhatsApp do prédio', 'Assistente com IA', 'Convenção', 'Relatório do mês', 'Painel da equipe', 'Conselho']) expect(map).toContain(piece)
    expect(sectionIds(draw('management', contact('')))).not.toContain('connections')
  })

  it('the page of the management service points at the tool alone in its footer', () => {
    const footer = management('').match(/<footer\b[^>]*>[\s\S]*?<\/footer>/)?.[0]
    expect(footer).toMatch(/href="\/para-condominios"[^>]*>Só a ferramenta para o seu prédio</)
  })

  it('no page offers something for free or a pilot with a term', () => {
    for (const page of pages) expect(draw(page, contact('5551000000000'))).not.toMatch(/60 dias|grátis/i)
    expect(renderLlms(contact('5551000000000'))).not.toMatch(/60 dias|grátis/i)
  })

  it('the opening of the pages about the whole product shows the list of conversations before any script runs', () => {
    for (const id of ['home', 'management'] as const) {
      const hero = draw(id, contact('')).match(/<section\b[\s\S]*?<\/section>/)?.[0]
      expect(hero?.match(/data-flow-row="true"/g)).toHaveLength(5)
      expect(hero).toContain('data-landing-mist="true"')
    }
  })

  it('the cards of the main page carry the contact for the browser to draw them again', () => {
    const address = (page: string) => page.match(/id="landing-product-cards"(?: data-sales-url="([^"]*)")?/)
    expect(address(draw('home', contact('5551000000000')))?.[1]).toMatch(/^https:\/\/wa\.me\/5551000000000\?text=/)
    expect(address(draw('home', contact('')))).not.toBeNull()
    expect(address(draw('home', contact('')))?.[1]).toBeUndefined()
  })

  it('each page hydrates its own frequent questions', () => {
    const faqs = pages.map((page) => draw(page, contact('')).match(/id="landing-faq-accordions" data-landing-page="([^"]+)"/)?.[1])
    expect(faqs).toEqual([...pages])
  })

  it('offers a meeting beside WhatsApp only once its address is given', () => {
    const meeting = 'https://agenda.exemplo.test/reuniao'
    for (const page of pages) {
      expect(draw(page, contact('5551000000000'))).not.toContain('Agendar uma reunião')
      const drawn = draw(page, contact('5551000000000', meeting))
      const footer = drawn.match(/<footer\b[^>]*>[\s\S]*?<\/footer>/)?.[0]
      expect(footer).toMatch(/href="https:\/\/wa\.me\/[^"]+"[\s\S]*?<\/a><a\b[^>]*href="https:\/\/agenda\.exemplo\.test\/reuniao"[^>]*data-landing-meeting="true"/)
    }
    const hero = draw('companies', contact('5551000000000', meeting)).match(/<section\b[\s\S]*?<\/section>/)?.[0]
    expect(hero).toMatch(/Fale com a equipe de vendas<\/a><a\b[^>]*href="https:\/\/agenda\.exemplo\.test\/reuniao"[^>]*>[\s\S]*Agendar uma reunião/)
  })

  it('shows the meeting alone when there is no WhatsApp number', () => {
    const page = draw('companies', contact('', 'https://agenda.exemplo.test/reuniao'))
    expect(page).not.toContain('wa.me')
    expect(page).toContain('Agendar uma reunião')
  })

  it('the structured data describes each page with its own questions, and only the service names a region', () => {
    const service = (page: (typeof pages)[number]) => (structuredData(page, contact('')) as { '@graph': Record<string, unknown>[] })['@graph'][2]
    expect(service('companies')).toMatchObject({ url: 'https://gestaointeligente.pampadevs.com/para-empresas-de-sindico', serviceType: 'Ferramenta para empresas de síndico profissional' })
    expect(service('companies')).not.toHaveProperty('areaServed')
    expect(service('home')).not.toHaveProperty('areaServed')
    expect(service('management')).toHaveProperty('areaServed')
    const questions = (structuredData('companies', contact('')) as { '@graph': { mainEntity?: { name: string }[] }[] })['@graph'][3]?.mainEntity?.map((q) => q.name)
    expect(questions).toContain('Como as contas entram no sistema?')
  })

  it('finds the page of an address, with or without a slash at the end or a query', () => {
    expect(publicPageAt('/')).toBe('home')
    expect(publicPageAt('/?utm_source=x')).toBe('home')
    expect(publicPageAt('/para-empresas-de-sindico')).toBe('companies')
    expect(publicPageAt('/para-condominios/')).toBe('condos')
    expect(publicPageAt('/sindicatura#faq')).toBe('management')
    expect(publicPageAt('/app/')).toBeNull()
    expect(publicPageAt('/tickets')).toBeNull()
  })
})

describe('the legal texts in the footer', () => {
  it('links the privacy policy and the terms from every page of the site', () => {
    const pages = [
      ...(['home', 'companies', 'condos', 'management'] as const).map((page) => draw(page, contact('5551000000000'))),
      renderNotFound({ heading: '/app/assets/heading.woff2', body: '/app/assets/body.woff2' }, contact('')),
    ]

    for (const page of pages) {
      const legal = page.match(/<nav[^>]*aria-label="Documentos legais"[^>]*>([\s\S]+?)<\/nav>/)?.[1]
      expect(legal).toContain('href="/privacidade"')
      expect(legal).toContain('href="/termos"')
      expect(legal).toContain('Política de Privacidade')
      expect(legal).toContain('Termos de Serviço')
    }
  })
})
