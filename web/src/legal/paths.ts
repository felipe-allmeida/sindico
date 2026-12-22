/** The legal texts of the site: the privacy policy and the terms of service. */
export type LegalPageId = 'privacy' | 'terms'

/**
 * The address of each legal text. These are the addresses given to the Meta review, so they do not change.
 * @remarks Kept apart from the texts, so the panel can link to them without carrying the texts and their parser.
 */
export const legalPaths: Record<LegalPageId, string> = { privacy: '/privacidade', terms: '/termos' }

/** Where people send requests about their personal data, as the privacy policy says. */
export const privacyEmail = 'privacidade@pampadevs.com'
