import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Checkbox } from '../Checkbox'

describe('Checkbox', () => {
  it('toggles through its visible label', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Checkbox label="Email notices" onChange={onChange} />)

    const checkbox = screen.getByRole('checkbox', { name: 'Email notices' })
    expect(checkbox.closest('label')).toHaveStyle({ width: '100%', margin: '0px' })
    expect(checkbox).not.toBeChecked()
    await user.click(screen.getByText('Email notices'))
    expect(checkbox).toBeChecked()
    expect(onChange).toHaveBeenCalledOnce()
  })

  it('preserves its checked state when disabled', async () => {
    const user = userEvent.setup()
    render(<Checkbox label="Email notices" checked disabled />)

    const checkbox = screen.getByRole('checkbox', { name: 'Email notices' })
    expect(checkbox).toBeDisabled()
    await user.click(screen.getByText('Email notices'))
    expect(checkbox).toBeChecked()
  })
})
