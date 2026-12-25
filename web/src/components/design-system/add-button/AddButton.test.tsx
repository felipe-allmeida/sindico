import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { AddButton, addButtonMark } from './AddButton'

describe('AddButton', () => {
  it('is one button named by the whole text, with a decorative plus', async () => {
    const add = vi.fn()
    const user = userEvent.setup()
    render(<AddButton label="Add deadline" onClick={add} />)

    const button = screen.getByRole('button', { name: 'Add deadline' })
    expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    expect(button).toHaveAttribute(addButtonMark, 'shown')
    await user.click(button)
    expect(add).toHaveBeenCalledOnce()
  })

  it('opens an address when it has one', () => {
    render(<MemoryRouter><AddButton label="New request" to="/tickets?new=1" /></MemoryRouter>)
    expect(screen.getByRole('link', { name: 'New request' })).toHaveAttribute('href', '/tickets?new=1')
  })

  it('tells the page it left the phone while a form or an item is open', () => {
    render(<AddButton label="Add deadline" hiddenOnPhone onClick={() => {}} />)
    expect(screen.getByRole('button', { name: 'Add deadline' })).toHaveAttribute(addButtonMark, 'hidden')
  })
})
