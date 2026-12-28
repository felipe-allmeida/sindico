import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { PieChart } from './PieChart'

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

  it('becomes a ring with a number in the middle, each slice in the colour of its tone, inside a card that names it', () => {
    render(<PieChart compact title="Asks by how they ended" categoryLabel="How it ended" valueLabel="Asks" center={{ value: '82%', label: 'without the team' }}
      data={[{ id: 'alone', label: 'Answered alone', value: 18, tone: 'blue' }, { id: 'request', label: 'Became a request', value: 4, tone: 'orange' }]}
    />)
    const figure = screen.getByRole('figure', { name: 'Asks by how they ended' })
    const arcs = [...figure.querySelectorAll('.MuiPieChart-arc')]
    expect(arcs.map((arc) => arc.getAttribute('fill'))).toEqual(['var(--mui-palette-chart-blue)', 'var(--mui-palette-chart-orange)'])
    expect(within(figure).getByText('82%')).toBeInTheDocument()
    expect(within(figure).getByText('without the team')).toBeInTheDocument()
    // The numbers stay in a table for screen readers, with nothing to open.
    expect(within(figure).getByRole('row', { name: /Became a request 4/ })).toBeInTheDocument()
    expect(figure.querySelector('details')).toBeNull()
  })
})
