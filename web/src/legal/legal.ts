import { parseLegal, type LegalDocument } from './markdown'
import { legalPaths, type LegalPageId } from './paths'
import privacy from './privacidade.md?raw'
import terms from './termos.md?raw'

export { legalPaths, type LegalPageId }

export const legalPages = Object.keys(legalPaths) as LegalPageId[]

const sources: Record<LegalPageId, string> = { privacy, terms }

/**
 * A legal text, ready for its page.
 * @remarks The texts are documents written in Portuguese in web/src/legal, outside the translation catalog (see
 * AGENTS.md), so the version a lawyer reviews is the one published. Only the build reads them: the panel and the
 * footer link to them through ./paths, which carries neither the texts nor their parser.
 */
export function legalDocument(page: LegalPageId): LegalDocument {
  return parseLegal(sources[page])
}
