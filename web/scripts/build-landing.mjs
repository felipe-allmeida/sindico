// Writes the landing page to dist/index.html after the panel was built to dist/app (see package.json "build").
// The page uses the font files and FAQ module the frontend build copied to dist/app/assets.
import { mkdirSync, copyFileSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'vite'

// Vite empties only dist/app: what an older build left beside it goes.
for (const name of readdirSync('dist')) if (name !== 'app') rmSync(`dist/${name}`, { recursive: true, force: true })

const assets = readdirSync('dist/app/assets')

/** The address of the font file of the panel build whose name starts with the prefix. */
function font(prefix) {
  const file = assets.find((name) => name.startsWith(prefix) && name.endsWith('.woff2'))
  if (!file) throw new Error(`The panel build has no font file starting with ${prefix}`)
  return `/app/assets/${file}`
}

const fonts = { heading: font('space-grotesk-latin-wght-normal-'), body: font('inter-latin-wght-normal-') }
const manifest = JSON.parse(readFileSync('dist/app/.vite/manifest.json', 'utf8'))
const faq = manifest['src/landing/faq-client.tsx']?.file
if (!faq) throw new Error('The frontend build has no landing FAQ module')
const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' })
try {
  const landing = await vite.ssrLoadModule('/src/landing/render.tsx')
  const { publicPages, publicPath } = await vite.ssrLoadModule('/src/landing/pages.ts')
  // The main page is index.html; each other page is a file named after its address, which nginx serves without .html.
  // The articles are in a folder of their own.
  mkdirSync('dist/artigos', { recursive: true })
  for (const page of publicPages) {
    const path = publicPath(page)
    const file = path === '/' ? 'dist/index.html' : `dist${path}.html`
    writeFileSync(file, landing.renderLanding({ ...fonts, faq: `/app/${faq}` }, page))
  }
  // The privacy policy and the terms of service, served by nginx like the other pages.
  const { legalPages, legalPaths } = await vite.ssrLoadModule('/src/legal/legal.ts')
  for (const page of legalPages) writeFileSync(`dist${legalPaths[page]}.html`, landing.renderLegal(fonts, page))
  // What nginx answers when an address does not exist.
  writeFileSync('dist/404.html', landing.renderNotFound(fonts))
  // For search engines and AI assistants: what to read, and the service in plain Markdown.
  writeFileSync('dist/robots.txt', landing.renderRobots())
  writeFileSync('dist/sitemap.xml', landing.renderSitemap())
  writeFileSync('dist/llms.txt', landing.renderLlms())
  // The icons and the picture of a shared link, at the root where crawlers may read them (robots.txt closes /app/).
  for (const name of landing.brandFiles) copyFileSync(`dist/app/${name}`, `dist/${name}`)
} finally {
  await vite.close()
}
console.log('landing pages written to dist/, with the legal texts, 404.html, robots.txt, sitemap.xml, llms.txt and the icons')
