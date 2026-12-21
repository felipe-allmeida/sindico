import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { configDefaults, defineConfig } from 'vitest/config'

// The local API listens on http://localhost:5081 (src/Sindico.Api/Properties/launchSettings.json).
const api = process.env.SINDICO_API_URL ?? 'http://localhost:5081'

/**
 * Serves the landing pages while developing, drawn on each request from src/landing: the main page at the root and
 * each other page at its address (src/landing/pages.ts). The build writes the same pages as plain HTML with
 * scripts/build-landing.mjs. SINDICO_MEETING_URL fills the meeting address, to preview its buttons before it is set.
 */
function landing(): Plugin {
  return {
    name: 'sindico-landing',
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        try {
          const { landingPageAt } = await server.ssrLoadModule('/src/landing/pages.ts')
          const page = landingPageAt(request.url ?? '')
          if (!page) return next()
          const { renderLanding } = await server.ssrLoadModule('/src/landing/render.tsx')
          const { defaultContact } = await server.ssrLoadModule('/src/landing/contact.ts')
          const { devFonts } = await server.ssrLoadModule('/src/landing/devFonts.ts')
          const contact = { ...defaultContact, meeting: process.env.SINDICO_MEETING_URL ?? defaultContact.meeting }
          response.setHeader('Content-Type', 'text/html; charset=utf-8')
          response.end(renderLanding({ ...devFonts, faq: '/app/src/landing/faq-dev.ts' }, page, contact))
        } catch (error) {
          next(error)
        }
      })
    },
  }
}

export default defineConfig({
  // The panel answers under /app; the landing page takes the root (scripts/build-landing.mjs writes it to dist/).
  base: '/app/',
  build: {
    outDir: 'dist/app',
    manifest: true,
    rolldownOptions: { input: { panel: 'index.html', 'landing-faq': 'src/landing/faq-client.tsx' } },
  },
  plugins: [react(), landing()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: api, changeOrigin: true, rewrite: (path) => path.replace(/^\/api/, '') },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // The tests run in UTC, as CI does, whatever the zone of the machine; the clock itself is fixed in setup.ts.
    env: { TZ: 'UTC' },
    // Suites sit beside the code they cover, named after it; checks over the whole site live in src/test.
    include: ['src/**/*.test.{ts,tsx}'],
    // A Stryker run that fails leaves its sandboxes behind; their tests are copies.
    exclude: [...configDefaults.exclude, '.stryker-tmp/**'],
    css: false,
    // A whole screen drawn with Material UI takes a few seconds in jsdom, more on a busy machine; the default 5s fails at random.
    testTimeout: 15_000,
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      // main.tsx only mounts the app; stories and test helpers are not product code.
      exclude: ['src/**/*.test.{ts,tsx}', 'src/**/*.stories.tsx', 'src/test/**', 'src/main.tsx', 'src/landing/devFonts.ts'],
      reporter: ['text', 'html', 'json-summary'],
      // Slightly below the measured values (06/12/2026), so coverage can only go up.
      // The whole site keeps the global floor. Rules and the API client sit higher, since screens are checked in the browser
      // and these files are not.
      thresholds: {
        lines: 88,
        statements: 87,
        functions: 82,
        branches: 78,
        'src/lib/**/*.ts': { lines: 95, statements: 95, functions: 90, branches: 90 },
        'src/api/**/*.ts': { lines: 95, statements: 95, functions: 90, branches: 85 },
      },
    },
  },
})
