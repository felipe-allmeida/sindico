// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { renderLanding, renderLlms, renderRobots, renderSitemap } from '../render'

const fonts = { heading: '/app/assets/heading.woff2', body: '/app/assets/body.woff2' }

describe('landing page', () => {
  it('is a whole page in Portuguese with its styles inside and no script but the theme choice', () => {
    const page = renderLanding(fonts, '5551000000000')

    expect(page).toMatch(/^<!doctype html>/)
    expect(page).toContain('<html lang="pt-BR">')
    expect(page).toContain('<title>Síndico: gestão de condomínio com cada promessa medida</title>')
    expect(page).toMatch(/<h1[^>]*>Gestão de condomínio com cada promessa medida e à vista de todos<\/h1>/)
    // The structured data is a script tag too, but a browser does not run it.
    expect(page.match(/<script[^>]*>/g)).toEqual(['<script src="/app/theme.js">', '<script type="application/ld+json">'])
    // The colours of both schemes travel in the page, so the dark choice applies before anything downloads.
    expect(page).toContain('--mui-palette-primary-main')
    expect(page).toContain('url(/app/assets/heading.woff2)')
  })

  it('leads to the panel and opens a WhatsApp conversation with the first message written', () => {
    const page = renderLanding(fonts, '5551000000000')

    expect(page).toContain('href="/app/"')
    expect(page).toContain(`href="https://wa.me/5551000000000?text=${encodeURIComponent('Olá! Quero saber mais sobre o serviço de sindicatura.')}"`)
    expect(page).toContain('Conversar pelo WhatsApp')
  })

  it('shows conversations on WhatsApp in the words of the assistant, with bold as WhatsApp shows it', () => {
    const page = renderLanding(fonts, '')

    expect(page).toContain('Como é a conversa no WhatsApp')
    expect(page).toContain('Chamado aberto. Protocolo: <b>1042</b>.')
    expect(page).toContain('Regimento interno.pdf')
    expect(page).not.toContain('*' + 'Salão')
  })

  it('without a number, offers only the way into the panel', () => {
    const page = renderLanding(fonts, '')

    expect(page).not.toContain('wa.me')
    expect(page).toContain('Entrar no painel')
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

    expect(text).toMatch(/^# Síndico\n\n> Um serviço de sindicatura/)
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
