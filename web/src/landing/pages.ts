/**
 * The public pages of the site: the main page, which presents the product and leads each audience to its page, the
 * pages made for each audience, and the articles, which answer a question people search for.
 * @remarks The page for professional management companies never links to the management service or to the articles,
 * which talk about hiring a manager, so nothing on it reads as competing with them.
 */
export type LandingPageId = 'home' | 'companies' | 'condos' | 'management'

/** An article: a page that answers one question. Its text is in src/i18n/articles.pt-BR.ts. */
export type ArticleId =
  'managerCost' | 'obligations' | 'renovation' | 'replaceManager' | 'managerKind' | 'assembly' | 'accounts' | 'noiseFine'

/** The page that lists every article, by subject. */
export type ArticleListId = 'articleList'

export type PublicPageId = LandingPageId | ArticleListId | ArticleId

/** The address of each page. The build writes each one as a plain HTML file (scripts/build-landing.mjs). */
export const landingPaths: Record<LandingPageId, string> = {
  home: '/',
  companies: '/para-empresas-de-sindico',
  condos: '/para-condominios',
  management: '/sindicatura',
}

/**
 * The address of each article, under the list of them.
 * @remarks It has no date: the texts are kept up to date, and a year in the address would make them look old. nginx.conf
 * serves any address under /artigos the build wrote, so a new article needs no change there.
 */
const articlePaths: Record<ArticleId, string> = {
  managerCost: '/artigos/quanto-custa-sindico-profissional',
  obligations: '/artigos/obrigacoes-do-condominio-porto-alegre',
  renovation: '/artigos/reforma-em-apartamento-regras',
  replaceManager: '/artigos/como-trocar-de-sindico',
  managerKind: '/artigos/sindico-morador-ou-profissional',
  assembly: '/artigos/assembleia-de-condominio-quorum',
  accounts: '/artigos/prestacao-de-contas-do-condominio',
  noiseFine: '/artigos/multa-por-barulho-no-condominio',
}

export const articleListPath = '/artigos'

export const landingPages = Object.keys(landingPaths) as LandingPageId[]

export const articles = Object.keys(articlePaths) as ArticleId[]

export const publicPages: PublicPageId[] = [...landingPages, 'articleList', ...articles]

export function isLandingPage(page: PublicPageId): page is LandingPageId {
  return page in landingPaths
}

export function isArticle(page: PublicPageId): page is ArticleId {
  return page in articlePaths
}

export function publicPath(page: PublicPageId): string {
  if (page === 'articleList') return articleListPath
  return isArticle(page) ? articlePaths[page] : landingPaths[page]
}

/** The page served at an address, or null when the address is not a public page. */
export function publicPageAt(path: string): PublicPageId | null {
  const clean = path.split(/[?#]/)[0]!.replace(/(.)\/$/, '$1')
  return publicPages.find((page) => publicPath(page) === clean) ?? null
}

/** Who an article speaks to: the page whose offer closes it and whose first message its WhatsApp button carries. */
export const articleAudience: Record<ArticleId, 'management' | 'condos'> = {
  managerCost: 'management',
  obligations: 'management',
  renovation: 'condos',
  replaceManager: 'management',
  managerKind: 'management',
  assembly: 'condos',
  accounts: 'condos',
  noiseFine: 'condos',
}
