import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { LineChart } from './LineChart'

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

describe('LineChart', () => {
  it('keeps zero separate from a missing observation in the data table', async () => {
    const user = userEvent.setup()
    render(<LineChart {...cartesianProps} />)
    const figure = screen.getByRole('figure', { name: 'Ticket counts' })
    expect(figure.querySelectorAll('.MuiLineChart-line')).toHaveLength(2)
    await user.click(within(figure).getByText('View ticket data'))

    const table = within(figure).getByRole('table', { name: 'Ticket counts' })
    const row = within(table).getByRole('row', { name: /February/ })
    const cells = within(row).getAllByRole('cell')
    expect(cells).toHaveLength(2)
    expect(cells[0]).toHaveTextContent('0')
    expect(cells[1]).toBeEmptyDOMElement()
  })

  it('paints a line in the colour of its series, and below zero in another colour when asked', () => {
    const data = [{ category: 'January', values: { balance: -2 } }, { category: 'February', values: { balance: 3 } }]
    const { unmount } = render(<LineChart title="Balance" dataLabel="See" categoryLabel="Month" series={[{ id: 'balance', label: 'Balance', color: '#111111' }]} data={data} />)
    let figure = screen.getByRole('figure', { name: 'Balance' })
    expect(figure.querySelector('.MuiLineChart-line')).toHaveAttribute('stroke', '#111111')
    expect(figure.querySelectorAll('linearGradient')).toHaveLength(0)
    unmount()

    render(<LineChart title="Balance" dataLabel="See" categoryLabel="Month" series={[{ id: 'balance', label: 'Balance', color: '#111111' }]}
      splitAtZero={{ below: '#ff0000', above: '#111111' }} data={data} />)
    figure = screen.getByRole('figure', { name: 'Balance' })
    const gradient = figure.querySelector('linearGradient')!
    expect(figure.querySelector('.MuiLineChart-line')).toHaveAttribute('stroke', `url(#${gradient.id})`)
    expect([...gradient.querySelectorAll('stop')].map((stop) => stop.getAttribute('stop-color'))).toEqual(['#ff0000', '#111111'])
    expect(figure.querySelectorAll('.MuiLineChart-line')).toHaveLength(1)
  })
})
