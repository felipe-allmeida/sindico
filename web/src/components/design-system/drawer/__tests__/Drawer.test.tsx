import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Button } from '../../button/Button'
import { Drawer } from '../Drawer'

describe('Drawer', () => {
  it('names the temporary dialog, closes on Escape, and restores focus', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()

    function Example(): ReactElement {
      const [open, setOpen] = useState(false)
      return (
        <>
          <Button onClick={() => setOpen(true)}>Open information</Button>
          <Drawer label="Building information" open={open} onClose={(_event, reason) => {
            onClose(reason)
            setOpen(false)
          }}>
            <Button onClick={() => setOpen(false)}>Close</Button>
          </Drawer>
        </>
      )
    }

    render(<Example />)
    const trigger = screen.getByRole('button', { name: 'Open information' })
    await user.click(trigger)
    const dialog = await screen.findByRole('dialog', { name: 'Building information' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(dialog.contains(document.activeElement)).toBe(true)
    await user.keyboard('{Escape}')

    expect(onClose).toHaveBeenCalledExactlyOnceWith('escapeKeyDown')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(trigger).toHaveFocus()
  })

  it('exposes a permanent drawer as a named region', () => {
    render(<Drawer label="Building information" variant="permanent">Office hours</Drawer>)
    const region = screen.getByRole('region', { name: 'Building information' })
    expect(region).toHaveTextContent('Office hours')
    expect(region).not.toHaveAttribute('aria-modal')
  })
})
