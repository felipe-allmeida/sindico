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
  /** Keeps the name of the column for a screen reader only, for a column of actions that needs no title. */
  hideHeader?: boolean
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
  /** The name of the group a row belongs to, such as its day: each run of rows of one group comes under a line with its name. */
  group?: (row: TRow) => string
}

export function DataTable<TRow>({
  caption, columns, rows, getRowId, emptyMessage, screenReaderOnly = false, details, group,
}: DataTableProps<TRow>): ReactElement {
  const captionId = useId()

  return (
    <TableContainer role="region" aria-labelledby={captionId} tabIndex={screenReaderOnly ? undefined : 0} sx={screenReaderOnly ? visuallyHidden : undefined}>
      <Table>
        {/* The heading over the table already names it on the screen; the caption names it for a screen reader. */}
        <Box component="caption" id={captionId} sx={visuallyHidden}>{caption}</Box>
        <TableHead>
          <TableRow>
            {columns.map(({ id, header, align, hideHeader }) => (
              <TableCell key={id} scope="col" align={align}>{hideHeader ? <Box component="span" sx={visuallyHidden}>{header}</Box> : header}</TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row, index) => {
            const more = details?.(row) ?? null
            const name = group?.(row)
            const starts = name !== undefined && (index === 0 || group?.(rows[index - 1]!) !== name)
            return (
              <Fragment key={getRowId(row)}>
                {starts && (
                  <TableRow>
                    <TableCell component="th" scope="colgroup" colSpan={columns.length} sx={{ pt: index === 0 ? 1.5 : 3, pb: 0.5, borderBottom: 0, typography: 'body2', fontWeight: 600 }}>{name}</TableCell>
                  </TableRow>
                )}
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
