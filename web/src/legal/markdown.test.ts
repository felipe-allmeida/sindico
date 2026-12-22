import { describe, expect, it } from 'vitest'
import { parseLegal } from './markdown'

describe('parseLegal', () => {
  it('takes the title and the date of the last update out of the body', () => {
    const document = parseLegal('# Política\n\nÚltima atualização: 22 de dezembro de 2026.\n\n## Quem somos\n\nTexto.')

    expect(document.title).toBe('Política')
    expect(document.updated).toBe('Última atualização: 22 de dezembro de 2026.')
    expect(document.html).not.toContain('Política</h1>')
    expect(document.html).not.toContain('Última')
    expect(document.html).toContain('<p>Texto.</p>')
  })

  it('gives each heading a stable id without accents', () => {
    const document = parseLegal('# T\n\n## Seção de exclusão\n\nTexto.')

    expect(document.headings).toEqual([{ id: 'secao-de-exclusao', text: 'Seção de exclusão', level: 2 }])
    expect(document.html).toContain('<h2 id="secao-de-exclusao">Seção de exclusão</h2>')
  })

  it('uses the id written after the heading', () => {
    const document = parseLegal('# T\n\n## Como excluir seus dados {#exclusao}\n\nTexto.')

    expect(document.headings).toEqual([{ id: 'exclusao', text: 'Como excluir seus dados', level: 2 }])
    expect(document.html).toContain('<h2 id="exclusao">Como excluir seus dados</h2>')
    expect(document.html).not.toContain('{#')
  })

  it('numbers headings that repeat', () => {
    const document = parseLegal('# T\n\n## Conta\n\n### Prazo\n\na\n\n## Prédio\n\n### Prazo\n\nb')

    expect(document.headings.map(({ id, level }) => [id, level])).toEqual([['conta', 2], ['prazo', 3], ['predio', 2], ['prazo-2', 3]])
  })

  it('refuses raw HTML', () => {
    expect(() => parseLegal('# T\n\n<script>alert(1)</script>')).toThrow(/raw HTML/)
    expect(() => parseLegal('# T\n\nTexto <b>forte</b>.')).toThrow(/raw HTML/)
  })

  it('keeps links and lists', () => {
    const document = parseLegal('# T\n\nEscreva para o [e-mail](mailto:privacidade@pampadevs.com).\n\n- item')

    expect(document.html).toContain('<a href="mailto:privacidade@pampadevs.com">e-mail</a>')
    expect(document.html).toContain('<li>item</li>')
  })

  it('takes only the first title and the first date: a later one stays in the text', () => {
    const document = parseLegal('# T\n\n\u00daltima atualiza\u00e7\u00e3o: 1.\n\n## A\n\n# Outro\n\n\u00daltima atualiza\u00e7\u00e3o: 2.')

    expect(document.title).toBe('T')
    expect(document.updated).toBe('\u00daltima atualiza\u00e7\u00e3o: 1.')
    expect(document.html).toContain('<h1>Outro</h1>')
    expect(document.html).toContain('atualiza\u00e7\u00e3o: 2.')
  })

  it('takes as the title only a heading of the first level', () => {
    const document = parseLegal('## Antes\n\n# T')

    expect(document.title).toBe('T')
    expect(document.headings).toEqual([{ id: 'antes', text: 'Antes', level: 2 }])
  })

  it('joins the words of an id with one hyphen and drops the punctuation at its ends', () => {
    const document = parseLegal('# T\n\n## Prazos  &  regras\n\n## (Contato.)')

    expect(document.headings.map(({ id }) => id)).toEqual(['prazos-regras', 'contato'])
  })

  it('leaves headings below the third level without an id and out of the sections', () => {
    const document = parseLegal('# T\n\n#### Nota')

    expect(document.html).toContain('<h4>Nota</h4>')
    expect(document.headings).toEqual([])
  })

  it('names the raw HTML it refused, without the line break after it', () => {
    expect(() => parseLegal('# T\n\n<div>x</div>\n\nTexto')).toThrow(/^Legal text has raw HTML: <div>x<\/div>$/)
  })
})
