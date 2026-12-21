/**
 * The public pages of the site: the main page, which presents the product and leads each audience to its page, and the
 * pages made for each audience.
 * @remarks The page for professional management companies never links to the management service, so nothing on it
 * reads as competing with them.
 */
export type LandingPageId = 'home' | 'companies' | 'condos' | 'management'

/** The address of each page. The build writes each one as a plain HTML file (scripts/build-landing.mjs). */
export const landingPaths: Record<LandingPageId, string> = {
  home: '/',
  companies: '/para-empresas-de-sindico',
  condos: '/para-condominios',
  management: '/sindicatura',
}

export const landingPages = Object.keys(landingPaths) as LandingPageId[]

/** The page served at an address, or null when the address is not a landing page. */
export function landingPageAt(path: string): LandingPageId | null {
  const clean = path.split(/[?#]/)[0]!.replace(/(.)\/$/, '$1')
  return landingPages.find((page) => landingPaths[page] === clean) ?? null
}
