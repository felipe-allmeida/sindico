import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Segmented } from './Segmented'

describe('Segmented', () => {
  const options = [
    { value: 'open', label: 'Open', count: 4 },
    { value: 'closed', label: 'Closed' },
  ] as const

  it('names the group, marks the option picked and says the count beside the name', () => {
    render(<Segmented label="Filter" options={[...options]} value="open" onChange={() => {}} />)

    const group = screen.getByRole('group', { name: 'Filter' })
    expect(within(group).getByRole('button', { name: 'Open 4' })).toHaveAttribute('aria-pressed', 'true')
    expect(within(group).getByRole('button', { name: 'Closed' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('tells which option was picked', async () => {
    const change = vi.fn()
    render(<Segmented label="Filter" options={[...options]} value="open" onChange={change} />)

    await userEvent.setup().click(screen.getByRole('button', { name: 'Closed' }))
    expect(change).toHaveBeenCalledWith('closed')
  })
})
