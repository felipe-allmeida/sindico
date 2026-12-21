import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'

const script = readFileSync('public/theme.js', 'utf8')

/** Runs the script as the page does, with the look its tag asks for. */
function run(landingTheme?: string) {
  const tag = document.createElement('script')
  if (landingTheme) tag.setAttribute('data-landing-theme', landingTheme)
  vi.spyOn(document, 'currentScript', 'get').mockReturnValue(tag)
  new Function(script)()
}

afterEach(() => {
  localStorage.removeItem('theme')
  document.documentElement.removeAttribute('data-theme')
})

describe('look applied before the page is drawn', () => {
  it('a public page is light even for who chose the dark look', () => {
    localStorage.setItem('theme', 'dark')
    run('light')
    expect(document.documentElement).toHaveAttribute('data-theme', 'light')
  })

  it('the panel keeps the look the person chose', () => {
    localStorage.setItem('theme', 'dark')
    run()
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
  })

  it('without a choice, the panel follows the device', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList)
    run()
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
  })
})
