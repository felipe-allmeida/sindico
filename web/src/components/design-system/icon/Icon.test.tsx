import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Icon, iconNames } from './Icon'

describe('Icon', () => {
  it('draws the icon of the name, hidden from screen readers, at the size asked for', () => {
    const { container } = render(<Icon name="Home" size={16} />)
    const svg = container.querySelector('svg')!
    expect(svg).toHaveAttribute('data-testid', 'HomeOutlinedIcon')
    expect(svg).toHaveAttribute('aria-hidden', 'true')
    expect(svg).toHaveStyle({ fontSize: '16px' })
  })

  it('is 22 pixels by default, the size of the menu', () => {
    const { container } = render(<Icon name="Bell" />)
    expect(container.querySelector('svg')).toHaveStyle({ fontSize: '22px' })
  })

  it('has a drawing for every name', () => {
    for (const name of iconNames) {
      const { container, unmount } = render(<Icon name={name} />)
      expect(container.querySelector('svg path')).not.toBeNull()
      unmount()
    }
  })
})
