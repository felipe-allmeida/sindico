import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { DataTable } from '../DataTable'
import type { DataTableProps } from '../DataTable'

describe('DataTable', () => {
  type Notice = { id: string; title: string; views: number }
  const columns: DataTableProps<Notice>['columns'] = [
    { id: 'title', header: 'Title', rowHeader: true, renderCell: (notice) => notice.title },
    { id: 'views', header: 'Views', align: 'right', renderCell: (notice) => notice.views },
  ]

  it('renders a named table with scoped headers and a keyboard-focusable container', async () => {
    const user = userEvent.setup()
    render(<DataTable caption="Notices" columns={columns} getRowId={(row) => row.id}
      rows={[{ id: 'inspection', title: 'Elevator inspection', views: 28 }]}
    />)

    const region = screen.getByRole('region', { name: 'Notices' })
    await user.tab()
    expect(region).toHaveFocus()
    const table = within(region).getByRole('table', { name: 'Notices' })
    expect(within(table).getByRole('columnheader', { name: 'Views' })).toHaveAttribute('scope', 'col')
    expect(within(table).getByRole('rowheader', { name: 'Elevator inspection' })).toHaveAttribute('scope', 'row')
    expect(within(table).getByRole('cell', { name: '28' })).toBeVisible()
  })

  it('spans all columns with the supplied empty message', () => {
    render(<DataTable caption="Notices" columns={columns} getRowId={(row) => row.id} rows={[]} emptyMessage="No notices." />)
    expect(screen.getByRole('cell', { name: 'No notices.' })).toHaveAttribute('colspan', '2')
  })
})
