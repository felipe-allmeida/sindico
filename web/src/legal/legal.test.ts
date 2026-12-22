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
