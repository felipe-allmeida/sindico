import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FacebookSdk } from './facebook'

const source = 'https://connect.facebook.net/pt_BR/sdk.js'
const scripts = () => [...document.head.querySelectorAll<HTMLScriptElement>(`script[src="${source}"]`)]
const sdk = () => ({ init: vi.fn<FacebookSdk['init']>(), login: () => {} }) satisfies FacebookSdk

/** Each test starts from a page that never loaded the SDK, as the cache lives in the module. */
const fresh = async () => {
  vi.resetModules()
  return import('./facebook')
}

beforeEach(() => { delete window.FB })
afterEach(() => {
  delete window.FB
  scripts().forEach((s) => s.remove())
})

describe('loadFacebook', () => {
  it('gives the SDK at once when the page already has it', async () => {
    const ready = sdk()
    window.FB = ready
    const { loadFacebook } = await fresh()

    await expect(loadFacebook('1234')).resolves.toBe(ready)
    expect(scripts()).toHaveLength(0)
  })

  it('adds the SDK once, in Portuguese, and starts it with the app ID of the server when it loads', async () => {
    const { loadFacebook } = await fresh()

    const first = loadFacebook('1234')
    const second = loadFacebook('1234')
    expect(second).toBe(first)
    expect(scripts()).toHaveLength(1)
    expect(scripts()[0]!.async).toBe(true)

    const loaded = sdk()
    window.FB = loaded
    scripts()[0]!.onload?.(new Event('load'))
    await expect(first).resolves.toBe(loaded)
    expect(loaded.init).toHaveBeenCalledWith({ appId: '1234', version: 'v23.0', cookie: false, xfbml: false })
  })

  it('fails when the script loads without the SDK, and tries again on the next call', async () => {
    const { loadFacebook } = await fresh()

    const first = loadFacebook('1234')
    scripts()[0]!.onload?.(new Event('load'))
    await expect(first).rejects.toThrow('Facebook sign-in did not load')

    const second = loadFacebook('1234')
    expect(second).not.toBe(first)
    expect(scripts()).toHaveLength(2)
  })

  it('fails when the script cannot be loaded', async () => {
    const { loadFacebook } = await fresh()

    const loading = loadFacebook('1234')
    scripts()[0]!.onerror?.(new Event('error'))

    await expect(loading).rejects.toThrow('Facebook sign-in did not load')
  })
})
