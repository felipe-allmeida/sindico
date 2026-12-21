import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach, beforeEach, expect, vi } from 'vitest'
import { features } from '../app/features'
import i18n from '../i18n'

// Each screen is fetched when first shown; with every test file running at once, that can take more than the default second.
// The home and the accounts draw charts, and their first drawing passed 4s on a busy machine. It stays below testTimeout.
configure({ asyncUtilTimeout: 10_000 })

// The landing page is drawn on the server, so its tests run without a browser (no window).
const browser = typeof window !== 'undefined'

// jsdom has no media queries; the device is light and wide, so MUI follows the light scheme.
if (browser && !window.matchMedia) {
  window.matchMedia = (query: string) => ({
    matches: false, media: query, onchange: null,
    addListener: () => {}, removeListener: () => {}, addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false,
  })
}

// Any text shown without a pt-BR translation fails the test that rendered it.
const missing: string[] = []
i18n.options.saveMissing = true
i18n.on('missingKey', (_languages, _namespace, key) => missing.push(key))

// The tests cover every part of the site; the ones about parts turned off say so themselves.
const allOn = () => { for (const key of Object.keys(features) as (keyof typeof features)[]) features[key] = true }
beforeEach(allOn)

// Every test starts at the same instant, in UTC: a Wednesday at midday in Brasília, far from midnight and from the turn
// of the month, so "3 hours ago" never becomes "yesterday" because of when the suite runs. Only Date is faked, and it
// stands still, so a date a suite works out once at the top of the file is the same when its tests run; the timers
// stay real, and a test that needs them fakes them itself. The clock is set before the suite is loaded too.
const NOW = new Date('2026-12-16T15:00:00Z')
const fixClock = () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
}
fixClock()
beforeEach(fixClock)

afterEach(() => {
  vi.useRealTimers()
  if (browser) {
    cleanup()
    sessionStorage.clear()
    localStorage.clear()
  }
  const found = missing.splice(0)
  expect(found, 'texts without a pt-BR translation').toEqual([])
})
