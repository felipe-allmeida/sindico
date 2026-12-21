import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Button } from './Button'

describe('Button', () => {
  it('preserves label casing, takes keyboard focus, and submits its form', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn((event) => event.preventDefault())
    render(<form onSubmit={onSubmit}><Button type="submit">Save changes</Button></form>)

    const button = screen.getByRole('button', { name: 'Save changes' })
    expect(button).toHaveStyle({ textTransform: 'none' })
    expect(button).toHaveClass('MuiButton-fullWidth')
    await user.tab()
    expect(button).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(onSubmit).toHaveBeenCalledOnce()
  })

  it('blocks activation when disabled or loading', () => {
    const onClick = vi.fn()
    const { rerender } = render(<Button disabled onClick={onClick}>Save</Button>)

    const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Save' })
    expect(button).toBeDisabled()
    button.click()

    rerender(<Button loading onClick={onClick}>Save</Button>)
    expect(button).toBeDisabled()
    expect(screen.getByRole('progressbar')).toBeInTheDocument()
    button.click()
    expect(onClick).not.toHaveBeenCalled()
  })

  it('is described by the text it points to, such as why it is off', () => {
    render(<><Button disabled aria-describedby="why">Save</Button><p id="why">Nothing changed yet.</p></>)

    expect(screen.getByRole('button', { name: 'Save' })).toHaveAccessibleDescription('Nothing changed yet.')
  })
})
