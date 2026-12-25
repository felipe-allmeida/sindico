import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { BottomSheet } from './BottomSheet'

describe('BottomSheet', () => {
  it('is a dialog named by its title, with the content and what stays at the foot', () => {
    render(<BottomSheet open onClose={() => {}} label="Filters" title="Filters" action={<button>See 56 records</button>}><p>Period</p></BottomSheet>)

    const sheet = screen.getByRole('dialog', { name: 'Filters' })
    expect(within(sheet).getByRole('heading', { name: 'Filters' })).toBeInTheDocument()
    expect(within(sheet).getByText('Period')).toBeInTheDocument()
    expect(within(sheet).getByRole('button', { name: 'See 56 records' })).toBeInTheDocument()
  })

  it('takes its name from the label when no title is drawn', () => {
    render(<BottomSheet open onClose={() => {}} label="Menu" tone="rail"><p>Home</p></BottomSheet>)
    expect(within(screen.getByRole('dialog', { name: 'Menu' })).queryByRole('heading')).not.toBeInTheDocument()
  })

  it('asks to close on Escape and on a tap outside it', async () => {
    const close = vi.fn()
    const user = userEvent.setup()
    render(<BottomSheet open onClose={close} label="Menu"><button>Home</button></BottomSheet>)

    await user.keyboard('{Escape}')
    expect(close).toHaveBeenCalledTimes(1)
    await user.click(document.querySelector('.MuiBackdrop-root')!)
    expect(close).toHaveBeenCalledTimes(2)
  })

  it('draws nothing while closed', async () => {
    render(<BottomSheet open={false} onClose={() => {}} label="Menu"><p>Home</p></BottomSheet>)
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })
})
