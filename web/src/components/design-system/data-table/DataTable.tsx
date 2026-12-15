import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import type { TableCellProps } from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import { useId } from 'react'
import type { Key, ReactElement, ReactNode } from 'react'
import { visuallyHidden } from '../../../theme/theme'

type DataTableColumn<TRow> = {
  id: string
  header: string
  renderCell: (row: TRow) => ReactNode
  align?: TableCellProps['align']
  rowHeader?: boolean
}

export type DataTableProps<TRow> = {
  caption: string
  columns: readonly DataTableColumn<TRow>[]
  rows: readonly TRow[]
  getRowId: (row: TRow) => Key
  emptyMessage?: string
  /** Read by screen readers only, such as the numbers behind a chart: out of sight and out of the tab order. */
  screenReaderOnly?: boolean
}

export function DataTable<TRow>({
  caption, columns, rows, getRowId, emptyMessage, screenReaderOnly = false,
}: DataTableProps<TRow>): ReactElement {
  const captionId = useId()

  return (
    <TableContainer role="region" aria-labelledby={captionId} tabIndex={screenReaderOnly ? undefined : 0} sx={screenReaderOnly ? visuallyHidden : undefined}>
      <Table>
        <caption id={captionId}>{caption}</caption>
        <TableHead>
          <TableRow>
            {columns.map(({ id, header, align }) => (
              <TableCell key={id} scope="col" align={align}>{header}</TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={getRowId(row)}>
              {columns.map(({ id, align, rowHeader, renderCell }) => (
                <TableCell key={id} component={rowHeader ? 'th' : 'td'} scope={rowHeader ? 'row' : undefined} align={align}>
                  {renderCell(row)}
                </TableCell>
              ))}
            </TableRow>
          ))}
          {rows.length === 0 && emptyMessage && (
            <TableRow><TableCell colSpan={columns.length}>{emptyMessage}</TableCell></TableRow>
          )}
        </TableBody>
      </Table>
    </TableContainer>
  )
}
