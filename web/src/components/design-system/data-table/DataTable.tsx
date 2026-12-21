import Box from '@mui/material/Box'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import type { TableCellProps } from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import { Fragment, useId } from 'react'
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
  /** What a row shows under it once opened, the whole width of the table, or null while it is closed. */
  details?: (row: TRow) => ReactNode | null
}

export function DataTable<TRow>({
  caption, columns, rows, getRowId, emptyMessage, screenReaderOnly = false, details,
}: DataTableProps<TRow>): ReactElement {
  const captionId = useId()

  return (
    <TableContainer role="region" aria-labelledby={captionId} tabIndex={screenReaderOnly ? undefined : 0} sx={screenReaderOnly ? visuallyHidden : undefined}>
      <Table>
        {/* The heading over the table already names it on the screen; the caption names it for a screen reader. */}
        <Box component="caption" id={captionId} sx={visuallyHidden}>{caption}</Box>
        <TableHead>
          <TableRow>
            {columns.map(({ id, header, align }) => (
              <TableCell key={id} scope="col" align={align}>{header}</TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => {
            const more = details?.(row) ?? null
            return (
              <Fragment key={getRowId(row)}>
                <TableRow sx={more === null ? undefined : { '& > *': { borderBottom: 0 } }}>
                  {columns.map(({ id, align, rowHeader, renderCell }) => (
                    <TableCell key={id} component={rowHeader ? 'th' : 'td'} scope={rowHeader ? 'row' : undefined} align={align}>
                      {renderCell(row)}
                    </TableCell>
                  ))}
                </TableRow>
                {more !== null && <TableRow><TableCell colSpan={columns.length} sx={{ pt: 0 }}>{more}</TableCell></TableRow>}
              </Fragment>
            )
          })}
          {rows.length === 0 && emptyMessage && (
            <TableRow><TableCell colSpan={columns.length}>{emptyMessage}</TableCell></TableRow>
          )}
        </TableBody>
      </Table>
    </TableContainer>
  )
}
