import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Split } from './Split'

/** The rules of the styles on the page that a wide screen applies to an element, as written. */
function wideRules(element: Element): string {
  const css = [...document.querySelectorAll('style')].map((style) => style.textContent).join('')
  const classes = [...element.classList].filter((name) => name.startsWith('css-'))
  return [...css.matchAll(/@media \(min-width:1200px\)\{([^{}]*)\{([^{}]*)\}\}/g)]
    .filter(([, selector]) => classes.some((name) => selector!.includes(name))).map(([, , rules]) => rules).join(';')
}

describe('Split', () => {
  const order = () => screen.getAllByText(/^(main|aside)$/).map((part) => part.textContent)
  const grid = () => wideRules(screen.getByText('aside').closest('div')!.parentElement!)
  const asideCell = () => wideRules(screen.getByText('aside').parentElement!)
  const mainCell = () => wideRules(screen.getByText('main').closest('.MuiStack-root')!.parentElement!)

  it('keeps the narrow column on its side, and puts it first only when asked', () => {
    const { rerender } = render(<Split aside={<p>aside</p>}><p>main</p></Split>)
    expect(order()).toEqual(['main', 'aside'])
    rerender(<Split side="left" aside={<p>aside</p>}><p>main</p></Split>)
    expect(order()).toEqual(['aside', 'main'])

    rerender(<Split asideFirst asideWidth={360} aside={<p>aside</p>}><p>main</p></Split>)
    expect(order()).toEqual(['aside', 'main'])
    expect(grid()).toContain('grid-template-columns:minmax(0,1fr) minmax(0,360px)')
    expect(asideCell()).toContain('grid-column:2')
    expect(mainCell()).toContain('grid-column:1')

    rerender(<Split side="left" asideFirst aside={<p>aside</p>}><p>main</p></Split>)
    expect(order()).toEqual(['aside', 'main'])
    expect(grid()).toContain('grid-template-columns:minmax(0,400px) minmax(0,1fr)')
    expect(asideCell()).toContain('grid-column:1')
    expect(mainCell()).toContain('grid-column:2')
  })
})
