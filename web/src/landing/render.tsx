import createCache from '@emotion/cache'
import Button from '@mui/material/Button'
import { CacheProvider } from '@emotion/react'
import createEmotionServer from '@emotion/server/create-instance'
import { renderToString } from 'react-dom/server'
import { t } from '../i18n'
import { PublicLayout } from '../layout/PublicLayout'
import { SiteTheme } from '../theme/SiteTheme'
import { salesWhatsApp, whatsAppLink } from './contact'
import { chats, features, questions, steps } from './content'
import { LandingPage, panelAddress as panelPath } from './LandingPage'

/** The addresses of the two font files the landing page uses: the headings and the text. */
export type LandingFonts = { heading: string; body: string }

/** The public address of the site, for search engines and for previews of a shared link. */
const siteAddress = 'https://sindico.pampadevs.com/'

/** Where Sign in leads, as a whole address. */
const panelAddress = `${siteAddress}app/`

/** Escapes a text placed inside an attribute or the title of the page. */
function escape(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/**
 * The landing page as a complete HTML document: drawn once with the components and the theme of the panel, with
 * the styles it uses written in the page and no script of its own, so a phone shows it without downloading React.
 * @remarks Only /app/theme.js runs, to apply the light or dark choice before the page is drawn.
 */
export function renderLanding(fonts: LandingFonts, whatsApp: string = salesWhatsApp): string {
  const cache = createCache({ key: 'lp' })
  const emotion = createEmotionServer(cache)
  const body = renderToString(
    <CacheProvider value={cache}>
      <SiteTheme>
        <PublicLayout action={<Button href={panelPath} variant="outlined" color="inherit" sx={{ bgcolor: 'transparent', borderColor: 'rail.soft', '&:hover': { bgcolor: 'rail.soft' } }}>{t('Sign in')}</Button>}>
          <LandingPage whatsApp={whatsApp} />
        </PublicLayout>
      </SiteTheme>
    </CacheProvider>,
  )
  const styles = emotion.constructStyleTagsFromChunks(emotion.extractCriticalToChunks(body))
  const title = escape(t('Sindico: condominium management with every promise measured'))
  const description = escape(t('A building management service in which the board and the residents follow, on their phone, the requests, the accounts and the obligations of the building.'))
  const structured = JSON.stringify(structuredData(whatsApp)).replace(/</g, '\\u003c')
  const fontFaces = [
    `@font-face{font-family:'Space Grotesk Variable';font-style:normal;font-display:swap;font-weight:300 700;src:url(${fonts.heading}) format('woff2-variations')}`,
    `@font-face{font-family:'Inter Variable';font-style:normal;font-display:swap;font-weight:100 900;src:url(${fonts.body}) format('woff2-variations')}`,
  ].join('')

  return `<!doctype html>
<html lang="pt-BR">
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
    <link rel="preload" href="${fonts.heading}" as="font" type="font/woff2" crossorigin />
    <link rel="preload" href="${fonts.body}" as="font" type="font/woff2" crossorigin />
    <script src="/app/theme.js"></script>
    <style>${fontFaces}</style>
    ${styles}
    <script type="application/ld+json">${structured}</script>
  </head>
  <body>
    ${body}
  </body>
</html>
`
}

/** The first message of a conversation started from the page. */
function firstMessage(): string {
  return t('Hello! I would like to know more about the building management service.')
}

/**
 * What search engines and AI assistants read about the service without reading the page: the service, who
 * provides it, how to reach it and the frequent questions, in the schema.org vocabulary.
 */
export function structuredData(whatsApp: string = salesWhatsApp): object {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Service',
        name: t('Sindico'),
        serviceType: t('Condominium management'),
        description: t('A building management service in which the board and the residents follow, on their phone, the requests, the accounts and the obligations of the building.'),
        url: siteAddress,
        areaServed: { '@type': 'Country', name: t('Brazil') },
        provider: { '@type': 'Organization', name: 'PampaDevs' },
        ...(whatsApp === '' ? {} : { availableChannel: { '@type': 'ServiceChannel', serviceUrl: whatsAppLink(whatsApp, firstMessage()) } }),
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
  const contact = [
    whatsApp === '' ? null : `- [${t('Talk on WhatsApp')}](${whatsAppLink(whatsApp, firstMessage())})`,
    `- [${t('Sign in to the panel')}](${panelAddress})`,
  ].filter((line) => line !== null).join('\n')
  return [
    `# ${t('Sindico')}`,
    `> ${t('A building management service in which the board and the residents follow, on their phone, the requests, the accounts and the obligations of the building.')}`,
    t('Sindico is a service by PampaDevs.'),
    `## ${t('How it works')}\n\n${list(steps())}`,
    `## ${t('What the conversation on WhatsApp looks like')}\n\n${t('The resident writes as to a person, and the assistant answers at any hour. Examples with made-up data.')}\n\n${chats().map((chat) => `### ${chat.title}\n\n${chat.messages.map((m) => `- **${m.from === 'resident' ? t('Resident') : t('Virtual assistant')}:** ${m.text.replace(/\*/g, '').replace(/\n+/g, ' ')}`).join('\n')}`).join('\n\n')}`,
    `## ${t('What the building follows on the phone')}\n\n${list(features())}`,
    `## ${t('What stays with the administrator')}\n\n${t('Bank slips, payroll and bookkeeping stay with the administrator of the building. The system records what was paid and received, and never moves money.')}`,
    `## ${t('Frequent questions')}\n\n${questions().map((q) => `### ${q.title}\n\n${q.text}`).join('\n\n')}`,
    `## ${t('Contact')}\n\n${contact}`,
  ].join('\n\n') + '\n'
}

/** The rules for crawlers: the landing page is open, the panel is private, and the sitemap says what to read. */
export function renderRobots(): string {
  return `User-agent: *\nDisallow: /app/\n\nSitemap: ${siteAddress}sitemap.xml\n`
}

/** The public addresses of the site, with the day they last changed. */
export function renderSitemap(changedOn: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${siteAddress}</loc><lastmod>${changedOn}</lastmod></url>
</urlset>
`
}
