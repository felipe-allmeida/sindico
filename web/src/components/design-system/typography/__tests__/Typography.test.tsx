import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Typography } from '../Typography'

describe('Typography', () => {
  it('renders a semantic heading independently of the visual variant', () => {
    render(<Typography component="h2" variant="h5">Building notices</Typography>)
    expect(screen.getByRole('heading', { level: 2, name: 'Building notices' })).toBeVisible()
  })

  it('preserves line breaks in a two-line preview', () => {
    render(<Typography preserveLineBreaks maxLines={2}>{'First line\nSecond line'}</Typography>)
    expect(screen.getByText(/First line/)).toHaveStyle({ whiteSpace: 'pre-wrap', WebkitLineClamp: '2' })
  })
})
