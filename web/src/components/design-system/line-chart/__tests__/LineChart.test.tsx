import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { LineChart } from '../LineChart'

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
})
