import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SiteTheme } from './SiteTheme'
import { printInLight, theme } from './theme'

describe('the look on paper', () => {
  it('sets the light colours over the dark scheme when printing', () => {
    const light = printInLight['@media print'][':root[data-theme="dark"]']

    expect(light).toMatchObject({ colorScheme: 'light' })
    expect(light?.['--mui-palette-text-primary']).toBe(theme.colorSchemes.light?.palette.text.primary)
    expect(light?.['--mui-palette-background-paper']).toBe(theme.colorSchemes.light?.palette.background.paper)
  })

  it('puts the print colours on the page', () => {
    render(<SiteTheme><p>Relatório</p></SiteTheme>)

    const styles = [...document.querySelectorAll('style')].map((style) => style.textContent).join('\n')
    expect(styles).toMatch(/@media print\s*{\s*:root\[data-theme="dark"\]\s*{[^}]*color-scheme:\s*light/)
  })
})
