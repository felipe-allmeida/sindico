import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { BarChart } from './BarChart'

const cartesianProps = {
  title: 'Ticket counts',
  description: 'Compares opened and closed tickets each month.',
  dataLabel: 'View ticket data',
  categoryLabel: 'Month',
  series: [{ id: 'opened', label: 'Opened' }, { id: 'closed', label: 'Closed' }],
  data: [
    { category: 'January', values: { opened: 12, closed: 8 } },
    { category: 'February', values: { opened: 0, closed: null } },
  ],
}

describe('BarChart', () => {
  it('renders the bars and provides a focusable disclosure for their values', async () => {
    const user = userEvent.setup()
    render(<BarChart {...cartesianProps} />)

    const figure = screen.getByRole('figure', { name: 'Ticket counts' })
    expect(figure).toHaveAccessibleDescription(cartesianProps.description)
    expect(figure.querySelectorAll('.MuiBarChart-element')).toHaveLength(3)
    expect(within(figure).getAllByText('Month', { selector: 'text, tspan' })).not.toHaveLength(0)
    const summary = within(figure).getByText('View ticket data')
    summary.focus()
    expect(summary).toHaveFocus()
    await user.click(summary)

    expect(summary.closest('details')).toHaveAttribute('open')
    const table = within(figure).getByRole('table', { name: 'Ticket counts' })
    expect(within(table).getByRole('columnheader', { name: 'Opened' })).toBeInTheDocument()
    expect(within(table).getByRole('rowheader', { name: 'January' })).toBeInTheDocument()
    expect(within(table).getByRole('cell', { name: '12' })).toBeInTheDocument()
    expect(within(table).getByRole('cell', { name: '8' })).toBeInTheDocument()
  })

  it('in a card that names it, keeps the name and the numbers for screen readers only, written as asked', () => {
    const { dataLabel: _, ...props } = cartesianProps
    render(<BarChart {...props} compact formatValue={(value) => `${value} un.`} />)

    const figure = screen.getByRole('figure', { name: 'Ticket counts' })
    expect(within(figure).queryByText('Month', { selector: 'text, tspan' })).not.toBeInTheDocument()
    expect(figure.querySelector('details')).toBeNull()
    const table = within(figure).getByRole('table', { name: 'Ticket counts' })
    expect(within(table).getByRole('cell', { name: '12 un.' })).toBeInTheDocument()
    expect(within(figure).getByRole('region')).not.toHaveAttribute('tabindex')
  })
})
