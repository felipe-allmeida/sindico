import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CircularProgress } from '../CircularProgress'

describe('CircularProgress', () => {
  it('exposes a named progress bar with its numeric value, including zero', () => {
    render(<CircularProgress label="Requests answered on time" value={0} />)
    const progress = screen.getByRole('progressbar', { name: 'Requests answered on time' })
    expect(progress).toHaveAttribute('aria-valuenow', '0')
  })

  it('uses indeterminate progress when no value is supplied', () => {
    render(<CircularProgress label="Loading requests" />)
    expect(screen.getByRole('progressbar', { name: 'Loading requests' })).not.toHaveAttribute('aria-valuenow')
  })
})
