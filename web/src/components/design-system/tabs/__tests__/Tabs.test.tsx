import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Tabs } from '../Tabs'

describe('Tabs', () => {
  const items = [
    { value: 'summary', label: 'Summary', content: 'Ticket summary' },
    { value: 'files', label: 'Attachments', content: 'Ticket files', disabled: true },
    { value: 'updates', label: 'Updates', content: 'Ticket updates' },
  ]

  it('uses arrow keys to move between enabled tabs and Enter to activate the linked panel', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Tabs label="Ticket details" items={items} onChange={onChange} />)

    const tablist = screen.getByRole('tablist', { name: 'Ticket details' })
    const summary = within(tablist).getByRole('tab', { name: 'Summary', selected: true })
    const updates = within(tablist).getByRole('tab', { name: 'Updates' })
    expect(within(tablist).getByRole('tab', { name: 'Attachments' })).toBeDisabled()
    expect(screen.getByRole('tabpanel', { name: 'Summary' })).toHaveTextContent('Ticket summary')
    await user.tab()
    expect(summary).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(updates).toHaveFocus()
    expect(summary).toHaveAttribute('aria-selected', 'true')
    await user.keyboard('{Enter}')

    const panel = screen.getByRole('tabpanel', { name: 'Updates' })
    expect(screen.queryByRole('tabpanel', { name: 'Summary' })).not.toBeInTheDocument()
    expect(updates).toHaveAttribute('aria-controls', panel.id)
    expect(panel).toHaveAttribute('aria-labelledby', updates.id)
    expect(onChange).toHaveBeenCalledExactlyOnceWith('updates')
  })

  it('uses an enabled fallback if the requested tab is unavailable', () => {
    const { rerender } = render(<Tabs label="Ticket details" items={items} value="updates" />)
    expect(screen.getByRole('tabpanel', { name: 'Updates' })).toBeVisible()

    rerender(<Tabs label="Ticket details" items={items} value="files" />)
    expect(screen.getByRole('tabpanel', { name: 'Summary' })).toBeVisible()
  })
})
