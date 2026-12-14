import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { List } from '../List'

describe('List', () => {
  it('renders a named ordered list when requested', () => {
    render(<List ordered aria-label="Latest events"><li>Notice published</li></List>)
    const list = screen.getByRole('list', { name: 'Latest events' })
    expect(list.tagName).toBe('OL')
    expect(screen.getByRole('listitem')).toHaveTextContent('Notice published')
  })

  it('defaults to an unordered list', () => {
    render(<List><li>Notice published</li></List>)
    expect(screen.getByRole('list').tagName).toBe('UL')
  })
})
