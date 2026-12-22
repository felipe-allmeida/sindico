import { Lexer, Marked, type Token, type Tokens } from 'marked'

/** A section of a legal text, as the contents of the page list it. */
export type LegalHeading = { id: string; text: string; level: 2 | 3 }

/** A legal text ready for the page: its title, the line with the date of the last update, the body and its sections. */
export type LegalDocument = { title: string; updated: string; html: string; headings: LegalHeading[] }

/** A section heading with the id it gets in the page. */
type SectionHeading = Tokens.Heading & { id: string }

/** The line that dates a legal text. Written with escapes so the source stays in English. */
const updatedLine = /^\u00daltima atualiza\u00e7\u00e3o/
/** An id written by hand at the end of a heading, as in "Como excluir seus dados {#exclusao}". */
const fixedId = /\s*\{#([a-z0-9-]+)\}\s*$/

const marked = new Marked({
  renderer: {
    heading(token) {
      const inner = this.parser.parseInline(token.tokens)
      const id = (token as Partial<SectionHeading>).id
      return id ? `<h${token.depth} id="${id}">${inner}</h${token.depth}>\n` : `<h${token.depth}>${inner}</h${token.depth}>\n`
    },
  },
})

/** The id a heading gets from its text: lower case, without accents, words joined by hyphens. */
function slug(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

/**
 * Turns a legal text written in Markdown into the parts of its page.
 * @remarks The first heading is the title and the line that starts with the date of the last update is kept apart, so
 * the page places both. Raw HTML is refused: the text is published as it is, and a pasted tag would reach the page.
 */
export function parseLegal(source: string): LegalDocument {
  const tokens = marked.lexer(source)
  marked.walkTokens(tokens, (token) => {
    if (token.type === 'html') throw new Error(`Legal text has raw HTML: ${token.raw.trim()}`)
  })

  let title = ''
  let updated = ''
  const body: Token[] = []
  const headings: LegalHeading[] = []
  const used = new Map<string, number>()
  for (const token of tokens) {
    if (!title && token.type === 'heading' && token.depth === 1) {
      title = token.text
      continue
    }
    if (!updated && token.type === 'paragraph' && updatedLine.test(token.text)) {
      updated = token.text
      continue
    }
    const section = token as Tokens.Heading
    if (token.type === 'heading' && (section.depth === 2 || section.depth === 3)) {
      const fixed = fixedId.exec(section.text)
      const text = fixed ? section.text.replace(fixedId, '') : section.text
      const base = fixed ? fixed[1]! : slug(text)
      const count = (used.get(base) ?? 0) + 1
      used.set(base, count)
      const id = count === 1 ? base : `${base}-${count}`
      const heading: SectionHeading = { ...section, text, tokens: Lexer.lexInline(text), id }
      headings.push({ id, text, level: section.depth })
      body.push(heading)
      continue
    }
    body.push(token)
  }

  return { title, updated, html: marked.parser(body), headings }
}
