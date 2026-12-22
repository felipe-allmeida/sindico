import { parseLegal, type LegalDocument } from './markdown'
import privacy from './privacidade.md?raw'
import terms from './termos.md?raw'

/** The legal texts of the site: the privacy policy and the terms of service. */
export type LegalPageId = 'privacy' | 'terms'

/** The address of each legal text. These are the addresses given to the Meta review, so they do not change. */
export const legalPaths: Record<LegalPageId, string> = { privacy: '/privacidade', terms: '/termos' }

export const legalPages = Object.keys(legalPaths) as LegalPageId[]

const sources: Record<LegalPageId, string> = { privacy, terms }

/**
 * A legal text, ready for its page.
 * @remarks The texts are documents written in Portuguese in web/src/legal, outside the translation catalog (see
 * AGENTS.md), so the version a lawyer reviews is the one published.
 */
export function legalDocument(page: LegalPageId): LegalDocument {
  return parseLegal(sources[page])
}
