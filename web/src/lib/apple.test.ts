import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppleId } from './apple'

const source = 'https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js'
const scripts = () => [...document.head.querySelectorAll<HTMLScriptElement>(`script[src="${source}"]`)]
const apple: AppleId = { auth: { init: () => {}, signIn: async () => ({ authorization: { id_token: 'x' } }) } }

/** Each test starts from a page that never loaded the script, as the cache lives in the module. */
const fresh = async () => {
  vi.resetModules()
  return import('./apple')
}

beforeEach(() => { delete window.AppleID })
afterEach(() => {
  delete window.AppleID
  scripts().forEach((s) => s.remove())
  vi.unstubAllEnvs()
})

describe('loadApple', () => {
  it('gives the object of Apple at once when the page already has it', async () => {
    window.AppleID = apple
    const { loadApple } = await fresh()

    await expect(loadApple()).resolves.toBe(apple)
    expect(scripts()).toHaveLength(0)
  })

  it('adds the script of Apple once and gives its object when it loads', async () => {
    const { loadApple } = await fresh()

    const first = loadApple()
    const second = loadApple()
    expect(second).toBe(first)
    expect(scripts()).toHaveLength(1)
    expect(scripts()[0]!.async).toBe(true)

    window.AppleID = apple
    scripts()[0]!.onload?.(new Event('load'))
    await expect(first).resolves.toBe(apple)
  })

  it('fails when the script loads without the object of Apple, and tries again on the next call', async () => {
    const { loadApple } = await fresh()

    const first = loadApple()
    scripts()[0]!.onload?.(new Event('load'))
    await expect(first).rejects.toThrow('Apple sign-in did not load')

    const second = loadApple()
    expect(second).not.toBe(first)
    expect(scripts()).toHaveLength(2)
  })

  it('fails when the script cannot be loaded', async () => {
    const { loadApple } = await fresh()

    const loading = loadApple()
    scripts()[0]!.onerror?.(new Event('error'))

    await expect(loading).rejects.toThrow('Apple sign-in did not load')
  })
})

describe('appleRedirectUri', () => {
  it('is the sign-in screen of the panel, under the address the panel is served at', async () => {
    vi.stubEnv('BASE_URL', '/app/')
    const { appleRedirectUri } = await fresh()
    expect(appleRedirectUri()).toBe(`${location.origin}/app/login`)
  })

  it('adds the slash the base may lack', async () => {
    vi.stubEnv('BASE_URL', '/painel')
    const { appleRedirectUri } = await fresh()
    expect(appleRedirectUri()).toBe(`${location.origin}/painel/login`)
  })
})
