import createCache from '@emotion/cache'
import { CacheProvider } from '@emotion/react'
import createEmotionServer from '@emotion/server/create-instance'
import { renderToString } from 'react-dom/server'
import { SiteTheme } from '../app/SiteTheme'
import { t } from '../i18n'
import { salesWhatsApp } from './contact'
import { LandingPage } from './LandingPage'

/** The addresses of the two font files the landing page uses: the headings and the text. */
export type LandingFonts = { heading: string; body: string }

/** The public address of the site, for search engines and for previews of a shared link. */
const siteAddress = 'https://sindico.pampadevs.com/'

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
        <LandingPage whatsApp={whatsApp} />
      </SiteTheme>
    </CacheProvider>,
  )
  const styles = emotion.constructStyleTagsFromChunks(emotion.extractCriticalToChunks(body))
  const title = escape(t('Sindico: condominium management with every promise measured'))
  const description = escape(t('A building management service in which the board and the residents follow, on their phone, the requests, the accounts and the obligations of the building.'))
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
  </head>
  <body>
    ${body}
  </body>
</html>
`
}
