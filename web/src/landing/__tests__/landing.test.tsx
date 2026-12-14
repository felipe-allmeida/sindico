// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { renderLanding } from '../render'

const fonts = { heading: '/app/assets/heading.woff2', body: '/app/assets/body.woff2' }

describe('landing page', () => {
  it('is a whole page in Portuguese with its styles inside and no script but the theme choice', () => {
    const page = renderLanding(fonts, '5551000000000')

    expect(page).toMatch(/^<!doctype html>/)
    expect(page).toContain('<html lang="pt-BR">')
    expect(page).toContain('<title>Síndico: gestão de condomínio com cada promessa medida</title>')
    expect(page).toMatch(/<h1[^>]*>Gestão de condomínio com cada promessa medida e à vista de todos<\/h1>/)
    expect(page.match(/<script[^>]*>/g)).toEqual(['<script src="/app/theme.js">'])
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

  it('without a number, offers only the way into the panel', () => {
    const page = renderLanding(fonts, '')

    expect(page).not.toContain('wa.me')
    expect(page).toContain('Entrar no painel')
  })
})
