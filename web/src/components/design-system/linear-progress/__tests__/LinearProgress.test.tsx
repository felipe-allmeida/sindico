import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { LinearProgress } from '../LinearProgress'

describe('LinearProgress', () => {
  it('names indeterminate progress and omits a progress value', () => {
    render(<LinearProgress label="Loading notices" />)
    const progress = screen.getByRole('progressbar', { name: 'Loading notices' })
    expect(progress).not.toHaveAttribute('aria-valuenow')
  })

  it('reports the current value and range for determinate progress', () => {
    render(<LinearProgress label="Uploading document" variant="determinate" min={10} max={30} value={17} />)
    const progress = screen.getByRole('progressbar', { name: 'Uploading document' })
    expect(progress).toHaveAttribute('aria-valuemin', '10')
    expect(progress).toHaveAttribute('aria-valuemax', '30')
    expect(progress).toHaveAttribute('aria-valuenow', '17')
  })

  it('reports actual progress separately from the buffered amount', () => {
    render(<LinearProgress label="Streaming inspection video" variant="buffer" value={30} valueBuffer={70} />)
    const progress = screen.getByRole('progressbar', { name: 'Streaming inspection video' })
    expect(progress).toHaveAttribute('aria-valuenow', '30')
    expect(progress.querySelector('.MuiLinearProgress-bar2')).toHaveStyle({ transform: 'translateX(-30%)' })
  })
})
