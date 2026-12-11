import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { BottomNavigation, Pagination, Tabs } from '..'

describe('Pagination', () => {
  it('marks the current page and selects the next page with the keyboard', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Pagination label="Notice pages" count={4} defaultPage={2} onChange={onChange} />)

    const navigation = screen.getByRole('navigation', { name: 'Notice pages' })
    expect(within(navigation).getByRole('button', { current: 'page' })).toHaveTextContent('2')
    within(navigation).getByRole('button', { name: /next page/i }).focus()
    await user.keyboard('{Enter}')

    expect(onChange).toHaveBeenCalledExactlyOnceWith(expect.anything(), 3)
    expect(within(navigation).getByRole('button', { current: 'page' })).toHaveTextContent('3')
  })
})

describe('BottomNavigation', () => {
  it('identifies the current destination among links', () => {
    render(<BottomNavigation label="Resident navigation" value="notices" items={[
      { label: 'Notices', value: 'notices', href: '/notices' },
      { label: 'Tickets', value: 'tickets', href: '/tickets' },
    ]} />)

    const navigation = screen.getByRole('navigation', { name: 'Resident navigation' })
    expect(within(navigation).getByRole('link', { name: 'Notices', current: 'page' })).toHaveAttribute('href', '/notices')
    expect(within(navigation).getByRole('link', { name: 'Tickets' })).not.toHaveAttribute('aria-current')
  })

  it('reports a selected view and allows the caller to update it', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const items = [{ label: 'Notices', value: 'notices' }, { label: 'Tickets', value: 'tickets' }]
    const { rerender } = render(<BottomNavigation label="Resident navigation" value="notices" items={items} onChange={onChange} />)

    await user.click(screen.getByRole('button', { name: 'Tickets', pressed: false }))
    expect(onChange).toHaveBeenCalledExactlyOnceWith('tickets')
    rerender(<BottomNavigation label="Resident navigation" value="tickets" items={items} onChange={onChange} />)
    expect(screen.getByRole('button', { name: 'Tickets', pressed: true })).toBeInTheDocument()
  })
})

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
