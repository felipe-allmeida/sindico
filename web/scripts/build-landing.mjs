// Writes the landing page to dist/index.html after the panel was built to dist/app (see package.json "build").
// The page is drawn once with the components and the theme of the panel (src/landing/render.tsx) and keeps no
// script of its own. It uses the font files the panel build copied to dist/app/assets.
import { readdirSync, rmSync, writeFileSync } from 'node:fs'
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
const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' })
try {
  const { renderLanding } = await vite.ssrLoadModule('/src/landing/render.tsx')
  writeFileSync('dist/index.html', renderLanding(fonts))
  // The panel is private: search engines read only the landing page.
  writeFileSync('dist/robots.txt', 'User-agent: *\nDisallow: /app/\n')
} finally {
  await vite.close()
}
console.log('landing page written to dist/index.html')
