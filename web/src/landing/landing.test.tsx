// @vitest-environment node
import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { brandFiles, renderLanding, renderLlms, renderRobots, renderSitemap, structuredData } from './render'

const fonts = { heading: '/app/assets/heading.woff2', body: '/app/assets/body.woff2', faq: '/app/assets/landing-faq.js' }

describe('landing page', () => {
  it('is a whole page in Portuguese with inlined styles and scripts for the header and FAQ', () => {
    const page = renderLanding(fonts, '5551000000000')

    expect(page).toMatch(/^<!doctype html>/)
    expect(page).toContain('<html lang="pt-BR" data-theme="dark">')
    expect(page).toContain('<title>Síndico profissional em Porto Alegre e região | Síndico</title>')
    expect(page).toMatch(/<h1[^>]*>Sindicatura profissional para condomínios em Porto Alegre e região<\/h1>/)
    expect(page).toMatch(/<p[^>]*>Conselho e moradores acompanham chamados, despesas e prazos pelo celular\. Uma assistente com IA tira dúvidas pelo WhatsApp\.<\/p>/)
    expect(page).toContain('Nossos síndicos profissionais cuidam das despesas, da manutenção e dos chamados de condomínios em Porto Alegre e região.')
    // The structured data is a script tag too, but a browser does not run it.
    expect(page.match(/<script[^>]*>/g)).toEqual([
      '<script src="/app/theme.js" data-default-theme="dark">',
      '<script type="application/ld+json">',
      '<script type="module" src="/app/assets/landing-faq.js">',
    ])
    expect(page).toContain('data-landing-theme-toggle="true"')
    // The colours of both schemes travel in the page, so the dark choice applies before anything downloads.
    expect(page).toContain('--mui-palette-primary-main')
    expect(page).toContain('url(/app/assets/heading.woff2)')
    expect(page).toContain('scroll-behavior:smooth')
  })

  it('offers sign-in immediately after the theme toggle in the header', () => {
    const page = renderLanding(fonts, '')
    const header = page.match(/<header\b[^>]*>[\s\S]*?<\/header>/)?.[0]
    expect(header).toMatch(/^<header\b[^>]* data-landing-header="true"/)
    expect(header).toMatch(/data-landing-theme-toggle="true"[\s\S]*?<\/button><a\b[^>]* href="\/app\/"[^>]*>Entrar<\/a>/)
  })

  it('uses the WhatsApp icon and contact link on all proposal buttons', () => {
    const page = renderLanding(fonts, '5551000000000')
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
    const page = renderLanding(fonts, '')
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
    const page = renderLanding(fonts, '')
    const footer = page.match(/<footer\b[^>]*>[\s\S]*?<\/footer>/)?.[0]
    expect(footer).toContain('O Síndico é um serviço da PampaDevs (CNPJ 61.102.377/0001-46), em Porto Alegre e região metropolitana.')
  })

  it('serves the main links inside a native mobile menu', () => {
    const page = renderLanding(fonts, '')
    const menu = page.match(/<details\b[^>]* data-landing-menu="true"[^>]*>[\s\S]*?<\/details>/)?.[0]
    expect(menu).toMatch(/<summary\b[^>]* aria-controls="landing-mobile-navigation"[^>]*>/)
    for (const href of ['#how-it-works', '#how-to-hire', '#services', '#whatsapp', '#faq']) {
      expect(menu).toContain('href="' + href + '"')
    }
  })

  it('shows six service cards and illustrates what residents can follow on their phones', () => {
    const page = renderLanding(fonts, '')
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
    expect(exampleCards.map((card) => card.match(/<li\b/g)?.length)).toEqual([2, 2, 2])
    expect(exampleCards[0]).toMatch(/Portão da garagem[\s\S]*?Respondido no prazo[\s\S]*?Protocolo 1042[\s\S]*?Luz queimada no corredor[\s\S]*?Em andamento/)
    expect(exampleCards[1]).toMatch(/Manutenção do elevador[\s\S]*?Com comprovante[\s\S]*?Limpeza das caixas d&#x27;água[\s\S]*?Com comprovante/)
    expect(exampleCards[2]).toMatch(/Relatório de novembro[\s\S]*?Disponível[\s\S]*?Relatório de outubro[\s\S]*?Disponível/)
  })

  it('cycles each resident preview card in sync with its featured benefit', () => {
    const page = renderLanding(fonts, '')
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
    const page = renderLanding(fonts, '')
    const whatsapp = page.match(/<section\b[^>]* id="whatsapp"[^>]*>[\s\S]*?<\/section>/)?.[0]

    expect(whatsapp).toContain('Como é a conversa no WhatsApp')
    const lightChats = whatsapp?.match(/<div\b[^>]* id="landing-whatsapp-examples"[^>]*><div\b[^>]* data-theme="light"[^>]*>([\s\S]*)<\/div><\/div>/)?.[1]
    expect(lightChats?.match(/<figure\b/g)).toHaveLength(2)
    expect(whatsapp).toContain('Chamado aberto. Protocolo: <b>1042</b>.')
    expect(whatsapp).toContain('Posso fazer obra no apartamento no sábado?')
    expect(whatsapp).not.toContain('documento do regimento')
    expect(whatsapp).not.toMatch(/<(?:input|button|form)\b/)
    expect(whatsapp).not.toContain('A equipe respondeu o seu chamado')
    expect(whatsapp).not.toContain('Regimento interno.pdf')
  })

  it('does not render contact links without a number', () => {
    const page = renderLanding(fonts, '')

    expect(page).not.toContain('wa.me')
    expect(page).not.toContain('Pedir proposta')
  })
})

describe('what search engines and AI assistants read', () => {
  it('the page carries the service and its frequent questions as schema.org data', () => {
    const page = renderLanding(fonts, '5551000000000')
    const json = page.match(/<script type="application\/ld\+json">(.*?)<\/script>/)?.[1] ?? ''
    const data = JSON.parse(json) as { '@graph': { '@type': string; mainEntity?: { name: string }[] }[] }

    expect(data['@graph'].map((node) => node['@type'])).toEqual(['Organization', 'WebSite', 'Service', 'FAQPage'])
    expect(data['@graph'][3]?.mainEntity?.map((q) => q.name)).toContain('O morador precisa instalar aplicativo?')
    // The same questions are on the page, as search engines require.
    expect(page).toContain('O morador precisa instalar aplicativo?')
  })

  it('the company and the region served are in the structured data, and the service points at the company', () => {
    const data = structuredData('') as { '@graph': Record<string, unknown>[] }
    const [organization, website, service] = data['@graph']

    expect(organization).toMatchObject({ '@id': 'https://pampadevs.com/#organization', name: 'PampaDevs', taxID: '61.102.377/0001-46', logo: 'https://sindico.pampadevs.com/favicon.svg' })
    expect(website).toMatchObject({ url: 'https://sindico.pampadevs.com/', inLanguage: 'pt-BR', publisher: { '@id': 'https://pampadevs.com/#organization' } })
    expect(service).toMatchObject({
      provider: { '@id': 'https://pampadevs.com/#organization' },
      areaServed: [{ '@type': 'City', name: 'Porto Alegre' }, { '@type': 'AdministrativeArea', name: 'Região Metropolitana de Porto Alegre' }],
    })
    expect(service).not.toHaveProperty('availableChannel')
  })

  it('a shared link shows the picture of the service, and the browser tab shows its icon', () => {
    const page = renderLanding(fonts, '')

    expect(page).toContain('<meta property="og:site_name" content="Síndico" />')
    expect(page).toContain('<meta property="og:image" content="https://sindico.pampadevs.com/og-image.png" />')
    expect(page).toContain('<meta property="og:image:width" content="1200" />')
    expect(page).toContain('<meta property="og:image:height" content="630" />')
    expect(page).toContain('<meta name="twitter:card" content="summary_large_image" />')
    expect(page).toContain('<link rel="icon" href="/favicon.svg" type="image/svg+xml" />')
    expect(page).toContain('<link rel="apple-touch-icon" href="/apple-touch-icon.png" />')
    // The build copies these files to the root; each one exists in the public folder of the panel.
    expect(brandFiles).toEqual(['favicon.ico', 'favicon.svg', 'apple-touch-icon.png', 'og-image.png'])
    for (const name of brandFiles) expect(existsSync(`public/${name}`), name).toBe(true)
  })

  it('llms.txt tells the service in Markdown, with the way to talk and to sign in', () => {
    const text = renderLlms('5551000000000')

    expect(text).toMatch(/^# Síndico\n\n> Nossos síndicos profissionais cuidam/)
    expect(text).toContain('O Síndico é um serviço da PampaDevs (CNPJ 61.102.377/0001-46), em Porto Alegre e região metropolitana.')
    expect(text).toContain('### Quanto custa o serviço?')
    expect(text).toContain('1. **Primeira conversa**')
    expect(text).toContain('4. **Contratação e transição**')
    expect(text).toContain('## O que nosso síndico faz')
    expect(text).toContain('## Perguntas frequentes')
    expect(text).toContain('- **Morador:** Posso fazer obra no apartamento no sábado?')
    expect(text).toContain('](https://wa.me/5551000000000?text=')
    expect(text).toContain('[Entrar no painel](https://sindico.pampadevs.com/app/)')
  })

  it('robots.txt keeps the panel private but its built files, and points at the sitemap, which lists the landing page', () => {
    expect(renderRobots()).toBe('User-agent: *\nAllow: /app/assets/\nDisallow: /app/\n\nSitemap: https://sindico.pampadevs.com/sitemap.xml\n')
    expect(renderSitemap()).toContain('<url><loc>https://sindico.pampadevs.com/</loc></url>')
  })
})
