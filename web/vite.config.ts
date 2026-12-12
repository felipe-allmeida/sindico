import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { configDefaults, defineConfig } from 'vitest/config'

// The local API listens on http://localhost:5081 (src/Sindico.Api/Properties/launchSettings.json).
const api = process.env.SINDICO_API_URL ?? 'http://localhost:5081'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: api, changeOrigin: true, rewrite: (path) => path.replace(/^\/api/, '') },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // Suites live in __tests__ folders beside the code they cover; nothing else is taken for a test.
    include: ['src/**/__tests__/**/*.{ts,tsx}'],
    // A Stryker run that fails leaves its sandboxes behind; their tests are copies.
    exclude: [...configDefaults.exclude, '.stryker-tmp/**'],
    css: false,
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      // main.tsx only mounts the app; stories and test helpers are not product code.
      exclude: ['src/**/__tests__/**', 'src/**/*.stories.tsx', 'src/test/**', 'src/main.tsx'],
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
