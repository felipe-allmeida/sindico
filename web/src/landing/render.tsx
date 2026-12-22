import createCache from '@emotion/cache'
import { CacheProvider } from '@emotion/react'
import createEmotionServer from '@emotion/server/create-instance'
import type { ReactElement } from 'react'
import { renderToString } from 'react-dom/server'
import { language, t } from '../i18n'
import { articleListText, articleText } from '../i18n/articles.pt-BR'
import { company } from '../components/design-system/brand/company'
import { SiteTheme } from '../theme/SiteTheme'
import { ArticleListPage } from './ArticleListPage'
import { ArticlePage } from './ArticlePage'
import { defaultContact, meetingUrl, provider, salesContactUrl, type SalesContact } from './contact'
import {
  assistantTasks, chats, companiesSummary, companyPanel, condosSummary, faqFor, features, hiringSteps, pilotSteps,
  productSummary, serviceSummary, services, steps, type Topic,
} from './content'
import { LandingPage, NotFoundPage } from './LandingPage'
import { articles, isArticle, isLandingPage, publicPages, publicPath, type ArticleId, type LandingPageId, type PublicPageId } from './pages'
import { productFeatures } from './product/features'
import { legalDocument, legalPages, legalPaths, type LegalPageId } from '../legal/legal'
import { LegalPage } from '../legal/LegalPage'

/** The addresses of the two font files the landing page uses: the headings and the text. */
export type LandingFonts = { heading: string; body: string }
type LandingAssets = LandingFonts & { faq: string }

/** The public address of the site, for search engines and for previews of a shared link. */
const siteAddress = 'https://gestaointeligente.pampadevs.com/'
/** The public pages are always light, whatever the person chose for the panel. */
const landingTheme = 'light'

/** Where Sign in leads, as a whole address. */
const panelAddress = `${siteAddress}app/`

/** The whole address of a page. */
export function pageAddress(page: PublicPageId): string {
  return `${siteAddress}${publicPath(page).slice(1)}`
}

/**
 * The icons and the picture of a shared link, copied by the build from the panel's public folder to the root of the
 * site (see scripts/build-landing.mjs), where crawlers may read them: robots.txt closes /app/.
 */
export const brandFiles = [
  'favicon.ico', 'favicon.svg', 'apple-touch-icon.png',
  'og-image.png', 'og-image-para-empresas-de-sindico.png', 'og-image-para-condominios.png', 'og-image-sindicatura.png',
] as const

/**
 * The picture shown when the address of a page is shared (WhatsApp, LinkedIn, search results), with its size in pixels.
 * @remarks The articles and their list share the one of the main page, which names the company and the product.
 */
function shareImage(page: PublicPageId): { address: string; width: number; height: number } {
  const name = page === 'home' || !isLandingPage(page) ? 'og-image.png' : `og-image-${publicPath(page).slice(1)}.png`
  return { address: `${siteAddress}${name}`, width: 1200, height: 630 }
}

/** The name of the service with the company, wherever it stands alone. */
const fullName = `${company} - ${t('Gestao Inteligente')}`

/**
 * What a page tells in its head: what it offers, the title of the tab, the main heading, the description of what is
 * offered and the snippet that search results show.
 * @remarks Search results cut a title near 60 characters and a snippet near 155, so both are written to fit.
 */
type PageMeta = { offer: string; title: string; heading: string; description: string; snippet: string; serviceType: string }

function pageMeta(page: LandingPageId): PageMeta {
  switch (page) {
    case 'home': return {
      offer: fullName,
      title: `${t('Condominium on WhatsApp')} | ${fullName}`,
      heading: `${t('The service of the condominium on WhatsApp.')} ${t('The assistant answers, books and opens requests.')}`,
      description: productSummary(),
      snippet: t('An assistant answers residents on WhatsApp from the convention and the rules, books common areas and opens requests. The team follows everything in a panel.'),
      serviceType: t('Condominium service on WhatsApp'),
    }
    case 'companies': return {
      offer: `${fullName} ${t('For managers')}`,
      title: `${t('For professional managers')} | ${fullName}`,
      heading: t('Serve more condominiums without growing your team'),
      description: companiesSummary(),
      snippet: t('Each building of your portfolio gets a WhatsApp with an assistant. Your team follows deadlines and history of every building in one panel.'),
      serviceType: t('Tool for professional management companies'),
    }
    case 'condos': return {
      offer: `${fullName} ${t('For condominiums')}`,
      title: `${t('For condominiums')} ${t('on WhatsApp')} | ${fullName}`,
      heading: t('The service of your condominium on WhatsApp, at any hour'),
      description: condosSummary(),
      snippet: t('For the resident manager, the board and the administration: an assistant answers residents on WhatsApp, books common areas and opens requests.'),
      serviceType: t('Tool for condominiums'),
    }
    case 'management': return {
      offer: t('Professional management service'),
      title: `${t('Professional condominium manager in Porto Alegre and its region')} | ${company}`,
      heading: t('Professional management for condominiums in Porto Alegre and its region'),
      description: serviceSummary(),
      snippet: t('Professional managers for condominiums in Porto Alegre and its region. The board and residents follow expenses, maintenance and requests on the phone.'),
      serviceType: t('Condominium management'),
    }
  }
}

/** What the head of any public page needs: the title of the tab, the main heading and the snippet of the search result. */
function headTexts(page: PublicPageId): Pick<PageMeta, 'title' | 'heading' | 'snippet'> {
  if (page === 'articleList') return articleListText
  return isArticle(page) ? articleText[page] : pageMeta(page)
}

/** Escapes a text placed inside an attribute or the title of the page. */
function escape(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/** The component of a public page. */
function publicPage(page: PublicPageId, contact: SalesContact): ReactElement {
  if (page === 'articleList') return <ArticleListPage contact={contact} />
  return isArticle(page) ? <ArticlePage article={page} contact={contact} /> : <LandingPage page={page} contact={contact} />
}

/**
 * A public page as an HTML document with its styles inlined and a module that hydrates the interactive sections.
 */
export function renderLanding(assets: LandingAssets, page: PublicPageId = 'home', contact: SalesContact = defaultContact): string {
  const cache = createCache({ key: 'lp' })
  const emotion = createEmotionServer(cache)
  const body = renderToString(
    <CacheProvider value={cache}>
      <SiteTheme>
        {publicPage(page, contact)}
      </SiteTheme>
    </CacheProvider>,
  )
  const styles = emotion.constructStyleTagsFromChunks(emotion.extractCriticalToChunks(body))
  const meta = headTexts(page)
  const title = escape(meta.title)
  // The picture of an article is the one of the main page, so it is described by what it shows.
  const imageText = escape(isLandingPage(page) ? meta.heading : fullName)
  const description = escape(meta.snippet)
  const address = pageAddress(page)
  const image = shareImage(page)
  const structured = JSON.stringify(structuredData(page, contact)).replace(/</g, '\\u003c')

  return `<!doctype html>
<html lang="pt-BR" data-theme="${landingTheme}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title}</title>
    <meta name="description" content="${description}" />
    <meta name="facebook-domain-verification" content="axrah7mn5o9tv7jguq42i4trrm77g6" />
    <script type="text/javascript">
      (function(c,l,a,r,i,t,y){
          c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
          t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
          y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
      })(window, document, "clarity", "script", "zwk9p4wmmt");
    </script>
    <link rel="canonical" href="${address}" />
    <meta property="og:type" content="${isArticle(page) ? 'article' : 'website'}" />
    <meta property="og:url" content="${address}" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:locale" content="pt_BR" />
    <meta property="og:site_name" content="${escape(fullName)}" />
    <meta property="og:image" content="${image.address}" />
    <meta property="og:image:width" content="${image.width}" />
    <meta property="og:image:height" content="${image.height}" />
    <meta property="og:image:alt" content="${imageText}" />
    <meta name="twitter:card" content="summary_large_image" />
    ${sharedHead(assets)}
    ${styles}
    <script type="application/ld+json">${structured}</script>
  </head>
  <body>
    ${body}
    <script type="module" src="${escape(assets.faq)}"></script>
  </body>
</html>
`
}

/** The whole address of the page of a legal text. */
export function legalAddress(page: LegalPageId): string {
  return `${siteAddress}${legalPaths[page].slice(1)}`
}

/** What search results show for each legal text. */
function legalSnippet(page: LegalPageId): string {
  return page === 'privacy'
    ? t('How Pampa Devs treats personal data in Gestao Inteligente.')
    : t('The rules for using Gestao Inteligente.')
}

/**
 * The page of a legal text as an HTML document with its styles inlined.
 * @remarks It runs no script of its own, the analytics included: it only has to be read, by people and by the review
 * of the WhatsApp app.
 */
export function renderLegal(assets: LandingFonts, page: LegalPageId, contact: SalesContact = defaultContact): string {
  const cache = createCache({ key: 'lp' })
  const emotion = createEmotionServer(cache)
  const body = renderToString(
    <CacheProvider value={cache}>
      <SiteTheme>
        <LegalPage page={page} contact={contact} />
      </SiteTheme>
    </CacheProvider>,
  )
  const styles = emotion.constructStyleTagsFromChunks(emotion.extractCriticalToChunks(body))
  const title = escape(`${legalDocument(page).title} | ${fullName}`)
  const description = escape(legalSnippet(page))
  const address = legalAddress(page)
  return `<!doctype html>
<html lang="pt-BR" data-theme="${landingTheme}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title}</title>
    <meta name="description" content="${description}" />
    <link rel="canonical" href="${address}" />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="${address}" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:locale" content="pt_BR" />
    <meta property="og:site_name" content="${escape(fullName)}" />
    ${sharedHead(assets)}
    ${styles}
  </head>
  <body>
    ${body}
  </body>
</html>
`
}

/** The part of the head every public page has: icons, fonts and the script that fixes the light theme. */
function sharedHead(assets: LandingFonts): string {
  const fontFaces = [
    `@font-face{font-family:'Space Grotesk Variable';font-style:normal;font-display:swap;font-weight:300 700;src:url(${assets.heading}) format('woff2-variations')}`,
    `@font-face{font-family:'Inter Variable';font-style:normal;font-display:swap;font-weight:100 900;src:url(${assets.body}) format('woff2-variations')}`,
  ].join('')
  return `<link rel="icon" href="/favicon.ico" sizes="32x32" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <link rel="preload" href="${assets.heading}" as="font" type="font/woff2" crossorigin />
    <link rel="preload" href="${assets.body}" as="font" type="font/woff2" crossorigin />
    <script src="/app/theme.js" data-landing-theme="${landingTheme}"></script>
    <style>${fontFaces}</style>`
}

/**
 * The page nginx answers with when an address does not exist: the header and footer of the site, and a way to each
 * page. Search engines do not keep it.
 */
export function renderNotFound(assets: LandingFonts, contact: SalesContact = defaultContact): string {
  const cache = createCache({ key: 'lp' })
  const emotion = createEmotionServer(cache)
  const body = renderToString(
    <CacheProvider value={cache}>
      <SiteTheme>
        <NotFoundPage contact={contact} />
      </SiteTheme>
    </CacheProvider>,
  )
  const styles = emotion.constructStyleTagsFromChunks(emotion.extractCriticalToChunks(body))
  return `<!doctype html>
<html lang="pt-BR" data-theme="${landingTheme}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escape(`${t('Page not found')} | ${fullName}`)}</title>
    <meta name="robots" content="noindex" />
    ${sharedHead(assets)}
    ${styles}
  </head>
  <body>
    ${body}
  </body>
</html>
`
}

/**
 * What search engines and AI assistants read about a page without reading it: what is offered, who provides it, how
 * to reach it and the frequent questions, or the article and its sources, in the schema.org vocabulary.
 */
export function structuredData(page: PublicPageId = 'home', contact: SalesContact = defaultContact): object {
  const organization = `${provider.url}#organization`
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': organization,
        name: provider.name,
        url: provider.url,
        taxID: provider.taxId,
        logo: `${siteAddress}apple-touch-icon.png`,
        address: { '@type': 'PostalAddress', addressLocality: 'Porto Alegre', addressRegion: 'RS', addressCountry: 'BR' },
      },
      {
        '@type': 'WebSite',
        '@id': `${siteAddress}#website`,
        name: fullName,
        url: siteAddress,
        inLanguage: 'pt-BR',
        publisher: { '@id': organization },
      },
      ...pageData(page, organization, contact),
    ],
  }
}

/** What a page is about, as schema.org nodes. */
function pageData(page: PublicPageId, organization: string, contact: SalesContact): object[] {
  if (page === 'articleList') return [articleListData()]
  return isArticle(page) ? [articleData(page, organization)] : offerData(page, organization, contact)
}

/** The list of articles as a schema.org node, in the order of the page. */
function articleListData(): object {
  const listed = articleListText.subjects.flatMap((subject) => subject.articles)
  return {
    '@type': 'CollectionPage',
    name: articleListText.heading,
    description: articleListText.snippet,
    url: pageAddress('articleList'),
    inLanguage: language,
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: listed.map((id, index) => ({ '@type': 'ListItem', position: index + 1, name: articleText[id].heading, url: pageAddress(id) })),
    },
  }
}

/** What a page offers and its frequent questions, as schema.org nodes. */
function offerData(page: LandingPageId, organization: string, contact: SalesContact): object[] {
  const contactUrl = salesContactUrl(contact.whatsApp, page)
  const meta = pageMeta(page)
  const address = pageAddress(page)
  return [
    {
      '@type': 'Service',
      name: meta.offer,
      serviceType: meta.serviceType,
      description: meta.description,
      url: address,
      image: shareImage(page).address,
      // Only the management service is bound to a region; the tool is not.
      ...(page === 'management' ? {
        areaServed: [
          { '@type': 'City', name: 'Porto Alegre' },
          { '@type': 'AdministrativeArea', name: t('Porto Alegre metropolitan region') },
        ],
      } : {}),
      provider: { '@id': organization },
      ...(contactUrl ? { availableChannel: { '@type': 'ServiceChannel', serviceUrl: contactUrl } } : {}),
    },
    {
      '@type': 'FAQPage',
      url: address,
      mainEntity: faqFor(page).map((q) => ({ '@type': 'Question', name: q.title, acceptedAnswer: { '@type': 'Answer', text: q.text } })),
    },
  ]
}

/**
 * An article as a schema.org node, with the sources it cites.
 * @remarks The date is the day the sources were last checked, written in the text, and never the day of the build.
 */
function articleData(article: ArticleId, organization: string): object {
  const { heading, snippet, sources, checkedOn } = articleText[article]
  return {
    '@type': 'Article',
    headline: heading,
    description: snippet,
    mainEntityOfPage: pageAddress(article),
    image: shareImage(article).address,
    inLanguage: language,
    dateModified: checkedOn,
    author: { '@id': organization },
    publisher: { '@id': organization },
    citation: sources.map(({ name, url }) => ({ '@type': 'CreativeWork', name, ...(url ? { url } : {}) })),
  }
}

/**
 * The product and the service told in plain Markdown for AI assistants (llms.txt, see llmstxt.org), with the same
 * texts as the pages.
 */
export function renderLlms(contact: SalesContact = defaultContact): string {
  const list = (topics: Topic[]) => topics.map((topic) => `- **${topic.title}**: ${topic.text}`).join('\n')
  const numbered = (topics: Topic[]) => topics.map(({ title, text }, index) => `${index + 1}. **${title}**: ${text}`).join('\n')
  const faq = (page: LandingPageId) => faqFor(page).map((q) => `#### ${q.title}\n\n${q.text}`).join('\n\n')
  const link = (page: LandingPageId) => `[${pageAddress(page)}](${pageAddress(page)})`
  const conversations = chats().map(({ title, initialMessages, draft, reply }) => {
    const messages = draft ? [...initialMessages, draft, reply] : [...initialMessages, reply]
    const transcript = messages.map(({ from, text }) => `- **${from === 'resident' ? t('Resident') : t('Virtual assistant')}:** ${text.replace(/\*/g, '').replace(/\n+/g, ' ')}`).join('\n')
    return `### ${title}\n\n${transcript}`
  }).join('\n\n')
  const contactUrl = salesContactUrl(contact.whatsApp, 'home')
  const meeting = meetingUrl(contact.meeting)
  const contactLines = [
    contactUrl ? `- [${t('Talk on WhatsApp')}](${contactUrl})` : null,
    meeting ? `- [${t('Schedule a meeting')}](${meeting})` : null,
    `- [${t('Sign in to the panel')}](${panelAddress})`,
  ].filter((line) => line !== null).join('\n')
  return [
    `# ${fullName}`,
    `> ${productSummary()}`,
    t('Gestao Inteligente is a product by Pampa Devs (CNPJ {{taxId}}), from Porto Alegre.', { taxId: provider.taxId }),
    `## ${t('What the assistant does on WhatsApp')}\n\n${list(assistantTasks())}`,
    `## ${t('What the product does')}\n\n${productFeatures().map(({ title, lead, points }) => `### ${title}\n\n${lead}\n\n${points.map((point) => `- ${point}`).join('\n')}`).join('\n\n')}`,
    `## ${t('What the conversation on WhatsApp looks like')}\n\n${t('The resident writes as to a person, and the assistant answers at any hour. Examples with made-up data.')}\n\n${conversations}`,
    `## ${t('For managers')}\n\n${link('companies')}\n\n${companiesSummary()}\n\n### ${t('The panel of your team')}\n\n${list(companyPanel())}\n\n### ${t('Pilot')}\n\n${numbered(pilotSteps())}\n\n### ${t('Frequent questions')}\n\n${faq('companies')}`,
    `## ${t('For condominiums')}\n\n${link('condos')}\n\n${condosSummary()}\n\n### ${t('What the building follows on the phone')}\n\n${list(features())}\n\n### ${t('Frequent questions')}\n\n${faq('condos')}`,
    `## ${t('Professional management service')}\n\n${link('management')}\n\n${serviceSummary()}\n\n${t('The management service is by Pampa Devs (CNPJ {{taxId}}), serving Porto Alegre and its metropolitan region.', { taxId: provider.taxId })}\n\n### ${t('How it works')}\n\n${list(steps())}\n\n### ${t('What our manager does')}\n\n${list(services())}\n\n### ${t('How to hire')}\n\n${numbered(hiringSteps())}\n\n### ${t('Frequent questions')}\n\n${faq('management')}`,
    `## ${t('Questions about condominiums')}\n\n${articles.map((id) => `### [${articleText[id].heading}](${pageAddress(id)})\n\n${articleText[id].answer}`).join('\n\n')}`,
    `## ${t('Contact')}\n\n${contactLines}`,
  ].join('\n\n') + '\n'
}

/**
 * The rules for crawlers: the landing pages are open, the panel is private, and the sitemap says what to read.
 * @remarks The built files of the panel stay open: the landing pages load their fonts from there.
 */
export function renderRobots(): string {
  return `User-agent: *\nAllow: /app/assets/\nDisallow: /app/\n\nSitemap: ${siteAddress}sitemap.xml\n`
}

/**
 * The public addresses of the site.
 * @remarks No date of change: the build would write the day of the build, and search engines stop trusting a date
 * that changes when the page does not.
 */
export function renderSitemap(): string {
  const urls = [...publicPages.map(pageAddress), ...legalPages.map(legalAddress)].map((address) => `  <url><loc>${address}</loc></url>`).join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`
}
