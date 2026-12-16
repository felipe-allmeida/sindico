// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { renderLanding, renderLlms, renderRobots, renderSitemap } from './render'

const fonts = { heading: '/app/assets/heading.woff2', body: '/app/assets/body.woff2', faq: '/app/assets/landing-faq.js' }

describe('landing page', () => {
  it('is a whole page in Portuguese with inlined styles and scripts for the header and FAQ', () => {
    const page = renderLanding(fonts, '5551000000000')

    expect(page).toMatch(/^<!doctype html>/)
    expect(page).toContain('<html lang="pt-BR" data-theme="dark">')
    expect(page).toContain('<title>Síndico: gestão de condomínio com cada promessa medida</title>')
    expect(page).toMatch(/<h1[^>]*>Sindicatura profissional para o seu condomínio<\/h1>/)
    expect(page).toContain('Nossos síndicos cuidam das despesas, da manutenção e dos chamados do condomínio.')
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

    const proposalLinks = (page.match(/<a\b[^>]*>[\s\S]*?<\/a>/g) ?? []).filter((link) => link.endsWith('Pedir proposta</a>'))
    expect(proposalLinks).toHaveLength(3)
    for (const link of proposalLinks) {
      expect(link).toContain('href="https://wa.me/5551000000000?text=')
      expect(link).toContain('<svg')
    }
    expect(page).toContain(`href="https://wa.me/5551000000000?text=${encodeURIComponent('Olá! Quero saber mais sobre o serviço de sindicatura.')}"`)
    const hiring = page.match(/<section\b[^>]* id="how-to-hire"[^>]*>[\s\S]*?<\/section>/)?.[0]
    expect(hiring).toMatch(/<a\b[^>]*href="https:\/\/wa\.me\/5551000000000\?text=[^"]+"[^>]*>[\s\S]*Pedir proposta<\/a>/)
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
    expect(faq?.match(/aria-expanded="false"/g)).toHaveLength(4)
    expect(faq).toMatch(/<h3[^>]*><button\b[^>]*aria-controls="landing-faq-1-panel"[^>]*>[\s\S]*?O morador precisa instalar aplicativo\?/)
    expect(faq).toMatch(/id="landing-faq-1-panel"[^>]*role="region"/)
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
    expect(residentSection?.match(/<h3\b/g)).toHaveLength(7)
    expect(residentSection).toMatch(/<h3[^>]*>Compromissos do mês<\/h3>/)
    expect(residentSection).toContain('Ilustração do painel com dados fictícios.')
    const preview = residentSection?.match(/<figure\b[^>]*>[\s\S]*?<\/figure>/)?.[0]
    expect(preview).toContain('Manutenção do elevador')
    expect(preview).toContain('Relatório de novembro')
  })

  it('shows conversations on WhatsApp in the words of the assistant, with bold as WhatsApp shows it', () => {
    const page = renderLanding(fonts, '')

    expect(page).toContain('Como é a conversa no WhatsApp')
    expect(page).toContain('Chamado aberto. Protocolo: <b>1042</b>.')
    expect(page).toContain('Regimento interno.pdf')
    expect(page).not.toContain('*' + 'Salão')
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

    expect(data['@graph'].map((node) => node['@type'])).toEqual(['Service', 'FAQPage'])
    expect(data['@graph'][1]?.mainEntity?.map((q) => q.name)).toContain('O morador precisa instalar aplicativo?')
    // The same questions are on the page, as search engines require.
    expect(page).toContain('O morador precisa instalar aplicativo?')
  })

  it('llms.txt tells the service in Markdown, with the way to talk and to sign in', () => {
    const text = renderLlms('5551000000000')

    expect(text).toMatch(/^# Síndico\n\n> Nossos síndicos cuidam/)
    expect(text).toContain('1. **Primeira conversa**')
    expect(text).toContain('4. **Contratação e transição**')
    expect(text).toContain('## O que nosso síndico faz')
    expect(text).toContain('## Perguntas frequentes')
    expect(text).toContain('- **Morador:** Posso fazer obra no apartamento no sábado?')
    expect(text).toContain('](https://wa.me/5551000000000?text=')
    expect(text).toContain('[Entrar no painel](https://sindico.pampadevs.com/app/)')
  })

  it('robots.txt keeps the panel private and points at the sitemap, which lists the landing page', () => {
    expect(renderRobots()).toBe('User-agent: *\nDisallow: /app/\n\nSitemap: https://sindico.pampadevs.com/sitemap.xml\n')
    expect(renderSitemap('2026-12-14')).toContain('<url><loc>https://sindico.pampadevs.com/</loc><lastmod>2026-12-14</lastmod></url>')
  })
})
