import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { PieChart } from '../PieChart'

describe('PieChart', () => {
  it('provides the slice labels and values as table rows', async () => {
    const user = userEvent.setup()
    render(<PieChart title="Tickets by status" dataLabel="View status data" categoryLabel="Status" valueLabel="Count"
      data={[{ id: 'open', label: 'Open', value: 7 }, { id: 'closed', label: 'Closed', value: 13 }]}
    />)
    const figure = screen.getByRole('figure', { name: 'Tickets by status' })
    expect(figure.querySelectorAll('.MuiPieChart-arc')).toHaveLength(2)
    await user.click(within(figure).getByText('View status data'))

    const table = within(figure).getByRole('table', { name: 'Tickets by status' })
    expect(within(table).getByRole('row', { name: /Open 7/ })).toBeInTheDocument()
    expect(within(table).getByRole('row', { name: /Closed 13/ })).toBeInTheDocument()
  })

  it('uses the supplied empty message for the chart and its data table', async () => {
    const user = userEvent.setup()
    render(<PieChart title="Tickets by status" dataLabel="View status data" categoryLabel="Status" valueLabel="Count"
      data={[]} emptyMessage="No tickets in this period."
    />)
    const figure = screen.getByRole('figure', { name: 'Tickets by status' })
    expect(figure.querySelector('.MuiPieChart-arc')).not.toBeInTheDocument()
    expect(within(figure).getAllByText('No tickets in this period.')).toHaveLength(2)

    await user.click(within(figure).getByText('View status data'))
    const table = within(figure).getByRole('table', { name: 'Tickets by status' })
    expect(within(table).getByRole('cell', { name: 'No tickets in this period.' })).toBeVisible()
  })
})
