import createCache from '@emotion/cache'
import { CacheProvider } from '@emotion/react'
import createEmotionServer from '@emotion/server/create-instance'
import { renderToString } from 'react-dom/server'
import { t } from '../i18n'
import { SiteTheme } from '../theme/SiteTheme'
import { provider, salesContactUrl, salesWhatsApp } from './contact'
import { chats, features, hiringSteps, questions, services, serviceSummary, steps } from './content'
import { LandingPage } from './LandingPage'

/** The addresses of the two font files the landing page uses: the headings and the text. */
export type LandingFonts = { heading: string; body: string }
type LandingAssets = LandingFonts & { faq: string }

/** The public address of the site, for search engines and for previews of a shared link. */
const siteAddress = 'https://sindico.pampadevs.com/'
const landingDefaultTheme = 'dark'

/** Where Sign in leads, as a whole address. */
const panelAddress = `${siteAddress}app/`

/**
 * The icons and the picture of a shared link, copied by the build from the panel's public folder to the root of the
 * site (see scripts/build-landing.mjs), where crawlers may read them: robots.txt closes /app/.
 */
export const brandFiles = ['favicon.ico', 'favicon.svg', 'apple-touch-icon.png', 'og-image.png'] as const

/** The picture shown when the address is shared (WhatsApp, LinkedIn, search results), with its size in pixels. */
const shareImage = { address: `${siteAddress}og-image.png`, width: 1200, height: 630 }

/** Escapes a text placed inside an attribute or the title of the page. */
function escape(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/**
 * The landing page as an HTML document with its styles inlined and a module that hydrates the interactive sections.
 */
export function renderLanding(assets: LandingAssets, whatsApp: string = salesWhatsApp): string {
  const cache = createCache({ key: 'lp' })
  const emotion = createEmotionServer(cache)
  const body = renderToString(
    <CacheProvider value={cache}>
      <SiteTheme>
        <LandingPage whatsApp={whatsApp} />
      </SiteTheme>
    </CacheProvider>,
  )
  const styles = emotion.constructStyleTagsFromChunks(emotion.extractCriticalToChunks(body))
  const title = escape(t('Professional condominium manager in Porto Alegre and its region | Sindico'))
  const heading = escape(t('Professional management for condominiums in Porto Alegre and its region'))
  const description = escape(serviceSummary())
  const structured = JSON.stringify(structuredData(whatsApp)).replace(/</g, '\\u003c')
  const fontFaces = [
    `@font-face{font-family:'Space Grotesk Variable';font-style:normal;font-display:swap;font-weight:300 700;src:url(${assets.heading}) format('woff2-variations')}`,
    `@font-face{font-family:'Inter Variable';font-style:normal;font-display:swap;font-weight:100 900;src:url(${assets.body}) format('woff2-variations')}`,
  ].join('')

  return `<!doctype html>
<html lang="pt-BR" data-theme="${landingDefaultTheme}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title}</title>
    <meta name="description" content="${description}" />
    <link rel="canonical" href="${siteAddress}" />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="${siteAddress}" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:locale" content="pt_BR" />
    <meta property="og:site_name" content="${escape(t('Sindico'))}" />
    <meta property="og:image" content="${shareImage.address}" />
    <meta property="og:image:width" content="${shareImage.width}" />
    <meta property="og:image:height" content="${shareImage.height}" />
    <meta property="og:image:alt" content="${heading}" />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="icon" href="/favicon.ico" sizes="32x32" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <link rel="preload" href="${assets.heading}" as="font" type="font/woff2" crossorigin />
    <link rel="preload" href="${assets.body}" as="font" type="font/woff2" crossorigin />
    <script src="/app/theme.js" data-default-theme="${landingDefaultTheme}"></script>
    <style>${fontFaces}</style>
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

/**
 * What search engines and AI assistants read about the service without reading the page: the service, who
 * provides it, how to reach it and the frequent questions, in the schema.org vocabulary.
 */
export function structuredData(whatsApp: string = salesWhatsApp): object {
  const contactUrl = salesContactUrl(whatsApp)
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
        logo: `${siteAddress}favicon.svg`,
      },
      {
        '@type': 'WebSite',
        '@id': `${siteAddress}#website`,
        name: t('Sindico'),
        url: siteAddress,
        inLanguage: 'pt-BR',
        publisher: { '@id': organization },
      },
      {
        '@type': 'Service',
        name: t('Sindico'),
        serviceType: t('Condominium management'),
        description: serviceSummary(),
        url: siteAddress,
        image: shareImage.address,
        areaServed: [
          { '@type': 'City', name: 'Porto Alegre' },
          { '@type': 'AdministrativeArea', name: t('Porto Alegre metropolitan region') },
        ],
        provider: { '@id': organization },
        ...(contactUrl ? { availableChannel: { '@type': 'ServiceChannel', serviceUrl: contactUrl } } : {}),
      },
      {
        '@type': 'FAQPage',
        mainEntity: questions().map((q) => ({ '@type': 'Question', name: q.title, acceptedAnswer: { '@type': 'Answer', text: q.text } })),
      },
    ],
  }
}

/**
 * The service told in plain Markdown for AI assistants (llms.txt, see llmstxt.org), with the same texts as the page.
 */
export function renderLlms(whatsApp: string = salesWhatsApp): string {
  const list = (topics: { title: string; text: string }[]) => topics.map((topic) => `- **${topic.title}**: ${topic.text}`).join('\n')
  const conversations = chats().map(({ title, initialMessages, draft, reply }) => {
    const messages = draft ? [...initialMessages, draft, reply] : [...initialMessages, reply]
    const transcript = messages.map(({ from, text }) => `- **${from === 'resident' ? t('Resident') : t('Virtual assistant')}:** ${text.replace(/\*/g, '').replace(/\n+/g, ' ')}`).join('\n')
    return `### ${title}\n\n${transcript}`
  }).join('\n\n')
  const contactUrl = salesContactUrl(whatsApp)
  const contact = [
    contactUrl ? `- [${t('Talk on WhatsApp')}](${contactUrl})` : null,
    `- [${t('Sign in to the panel')}](${panelAddress})`,
  ].filter((line) => line !== null).join('\n')
  return [
    `# ${t('Sindico')}`,
    `> ${serviceSummary()}`,
    t('Sindico is a service by PampaDevs (CNPJ {{taxId}}), serving Porto Alegre and its metropolitan region.', { taxId: provider.taxId }),
    `## ${t('How it works')}\n\n${list(steps())}`,
    `## ${t('What our manager does')}\n\n${list(services())}`,
    `## ${t('What the conversation on WhatsApp looks like')}\n\n${t('The resident writes as to a person, and the assistant answers at any hour. Examples with made-up data.')}\n\n${conversations}`,
    `## ${t('What the building follows on the phone')}\n\n${list(features())}`,
    `## ${t('How to hire')}\n\n${hiringSteps().map(({ title, text }, index) => `${index + 1}. **${title}**: ${text}`).join('\n')}`,
    `## ${t('Frequent questions')}\n\n${questions().map((q) => `### ${q.title}\n\n${q.text}`).join('\n\n')}`,
    `## ${t('Contact')}\n\n${contact}`,
  ].join('\n\n') + '\n'
}

/**
 * The rules for crawlers: the landing page is open, the panel is private, and the sitemap says what to read.
 * @remarks The built files of the panel stay open: the landing page loads its fonts from there.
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
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${siteAddress}</loc></url>
</urlset>
`
}
