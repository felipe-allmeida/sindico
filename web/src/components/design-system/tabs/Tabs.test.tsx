import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createTheme } from '@mui/material/styles'
import { Tabs } from './Tabs'

/** A colour of the theme as the browser reports it. */
const hex = (color: string) => { const n = Number.parseInt(color.slice(1), 16); return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})` }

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

  it('shows how many things in a tab ask for something, read in words, and nothing at zero', () => {
    render(<Tabs label="Ticket details" items={[
      { value: 'late', label: 'Late', content: 'Late tickets', count: { value: 3, tone: 'bad', label: '3 need attention' } },
      { value: 'near', label: 'Near', content: 'Near tickets', count: { value: 1, tone: 'wait', label: '1 needs attention' } },
      { value: 'calm', label: 'Calm', content: 'Calm tickets', count: { value: 0, tone: 'wait', label: '0 need attention' } },
    ]} />)

    const late = screen.getByRole('tab', { name: 'Late (3 need attention)' }).querySelector('[aria-hidden]')!
    const near = screen.getByRole('tab', { name: 'Near (1 needs attention)' }).querySelector('[aria-hidden]')!
    expect(late).toHaveTextContent('3')
    expect(near).toHaveTextContent('1')
    // Red when something is late, yellow when it is only near: the colours of error and warning.
    const theme = createTheme()
    expect(getComputedStyle(late).color).toBe(hex(theme.palette.error.main))
    expect(getComputedStyle(near).color).toBe(hex(theme.palette.warning.dark))
    expect(getComputedStyle(late).marginLeft).not.toBe('')
    expect(screen.getByRole('tab', { name: 'Calm' })).toHaveTextContent(/^Calm$/)
  })
})
