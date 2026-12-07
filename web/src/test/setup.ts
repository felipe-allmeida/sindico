import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, expect } from 'vitest'
import i18n from '../i18n'

// Any text shown without a pt-BR translation fails the test that rendered it.
const missing: string[] = []
i18n.options.saveMissing = true
i18n.on('missingKey', (_languages, _namespace, key) => missing.push(key))

afterEach(() => {
  cleanup()
  sessionStorage.clear()
  const found = missing.splice(0)
  expect(found, 'texts without a pt-BR translation').toEqual([])
})
