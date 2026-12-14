import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Avatar } from '../../avatar/Avatar'
import { Chip } from '../Chip'

describe('Chip', () => {
  it('displays a status label as text', () => {
    render(<Chip label="Published" color="success" />)
    expect(screen.getByText('Published')).toBeVisible()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('shows an optional avatar without announcing initials alongside the visible name', () => {
    render(<Chip label="Maria Lima" avatar={<Avatar alt="">ML</Avatar>} />)
    expect(screen.getByText('Maria Lima')).toBeVisible()
    expect(screen.getByText('ML')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })
})
