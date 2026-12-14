import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Alert } from '../Alert'

describe('Alert', () => {
  it('announces a message without adding a dismissal action by default', () => {
    render(<Alert severity="warning">The pool is closed.</Alert>)
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('The pool is closed.')
    expect(within(alert).queryByRole('button')).not.toBeInTheDocument()
  })

  it('forwards dismissal from the labeled close button', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<Alert onClose={onClose} closeText="Dismiss notice">A notice was published.</Alert>)

    await user.click(screen.getByRole('button', { name: 'Dismiss notice' }))
    expect(onClose).toHaveBeenCalledOnce()
  })
})
