import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ListItem } from '../ListItem'

describe('ListItem', () => {
  it('renders as a semantic item inside a list', () => {
    render(<ul><ListItem>Notice published</ListItem></ul>)
    expect(screen.getByRole('listitem')).toHaveTextContent('Notice published')
  })
})
