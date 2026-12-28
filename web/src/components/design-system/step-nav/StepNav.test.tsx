import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { StepNav } from './StepNav'

describe('StepNav', () => {
  it('shows where it is between two named arrows and steps each way', async () => {
    const back = vi.fn()
    const forward = vi.fn()
    const user = userEvent.setup()
    render(<StepNav label="Year" value="2026" previous={{ label: 'Previous year', onClick: back }} next={{ label: 'Next year', onClick: forward }} />)

    const nav = screen.getByRole('navigation', { name: 'Year' })
    expect(within(nav).getByText('2026')).toBeInTheDocument()
    await user.click(within(nav).getByRole('button', { name: 'Previous year' }))
    await user.click(within(nav).getByRole('button', { name: 'Next year' }))
    expect([back.mock.calls.length, forward.mock.calls.length]).toEqual([1, 1])
  })

  it('turns off the arrow with nothing that way', () => {
    render(<StepNav label="Month" value="dezembro de 2026" fill previous={{ label: 'Previous month', onClick: () => {} }} next={{ label: 'Next month', onClick: () => {}, disabled: true }} />)
    expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Previous month' })).toBeEnabled()
  })
})
