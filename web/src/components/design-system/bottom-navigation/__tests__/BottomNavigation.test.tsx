import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { BottomNavigation } from '../BottomNavigation'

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
