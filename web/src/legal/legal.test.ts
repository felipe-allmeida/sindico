import { describe, expect, it } from 'vitest'
import { legalDocument, legalPages, legalPaths } from './legal'

describe('the legal texts', () => {
  it('lives at the addresses given to the Meta review', () => {
    expect(legalPaths).toEqual({ privacy: '/privacidade', terms: '/termos' })
    expect(legalPages).toEqual(['privacy', 'terms'])
  })

  it.each(['privacy', 'terms'] as const)('opens %s with the title and the date of the last update', (page) => {
    const document = legalDocument(page)

    expect(document.title).not.toBe('')
    expect(document.updated).toBe('Última atualização: 22 de dezembro de 2026.')
  })

  it('names who answers for the data and how to reach them', () => {
    const { html } = legalDocument('privacy')

    expect(html).toContain('PAMPA DEVS - CONSULTORIA E DESENVOLVIMENTO DE TI LTDA')
    expect(html).toContain('61.102.377/0001-46')
    expect(html).toContain('Felipe de Almeida')
    expect(html).toContain('privacidade@pampadevs.com')
    expect(html).not.toContain('gmail.com')
  })

  it('tells who receives the data and where it is kept', () => {
    const { html } = legalDocument('privacy')

    for (const name of ['Microsoft Azure', 'Estados Unidos', 'Meta', 'Anthropic', 'Google', 'Microsoft Clarity']) expect(html).toContain(name)
  })

  it('has the section the Meta review links to', () => {
    expect(legalDocument('privacy').headings).toContainEqual(expect.objectContaining({ id: 'exclusao', level: 2 }))
  })

  it('states the deadlines it promises', () => {
    const privacy = legalDocument('privacy').html
    const terms = legalDocument('terms').html

    expect(privacy).toContain('90 dias')
    expect(privacy).toContain('15 dias')
    for (const text of ['193', '190', 'Porto Alegre', '18 anos']) expect(terms).toContain(text)
  })

  it('links each document to the other', () => {
    expect(legalDocument('privacy').html).toContain('href="/termos"')
    expect(legalDocument('terms').html).toContain('href="/privacidade"')
  })
})

describe('what the privacy policy promises, against what the system does', () => {
  const privacy = legalDocument('privacy').html
  const deletion = privacy.slice(privacy.indexOf('id="exclusao"'), privacy.indexOf('<h2', privacy.indexOf('id="exclusao"')))

  it('names every way of signing in, and tells how to undo each in the deletion section', () => {
    for (const provider of ['Google', 'Apple', 'Facebook']) {
      expect(privacy).toContain(provider)
      expect(deletion).toContain(provider)
    }
  })

  it('claims no identifier of the Google account, which the system does not keep', () => {
    expect(privacy).not.toContain('identificador da conta Google')
  })

  it('says the AI also reads the files the team of the building imports', () => {
    expect(privacy).toContain('arquivos que a equipe do prédio importa')
  })

  it('says removing someone in Pessoas takes them out of the building and keeps the account', () => {
    expect(deletion).toContain('tira a pessoa do prédio')
    expect(deletion).not.toContain('sem o seu nome')
  })

  it('promises no legal period for access records, which the logs do not reach', () => {
    expect(privacy).not.toContain('registros de acesso')
  })
})
