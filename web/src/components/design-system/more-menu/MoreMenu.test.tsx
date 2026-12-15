import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { MoreMenu } from './MoreMenu'

describe('MoreMenu', () => {
  it('opens the actions from the button and closes after one is picked', async () => {
    const close = vi.fn()
    const user = userEvent.setup()
    render(<MoreMenu label="More actions" items={[{ label: 'Close the request', onClick: close }]} />)

    const button = screen.getByRole('button', { name: 'More actions' })
    expect(button).toHaveAttribute('aria-expanded', 'false')
    await user.click(button)
    await user.click(screen.getByRole('menuitem', { name: 'Close the request' }))

    expect(close).toHaveBeenCalledOnce()
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument())
  })
})
