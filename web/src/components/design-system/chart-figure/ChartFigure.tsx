import Box from '@mui/material/Box'
import { ChartsLocalizationProvider } from '@mui/x-charts/ChartsLocalizationProvider'
import { useId } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { visuallyHidden } from '../../../theme/theme'
import { DataTable } from '../data-table/DataTable'
import type { DataTableProps } from '../data-table/DataTable'

export type ChartProps = {
  title: string
  description?: string
  height?: number
  emptyMessage?: string
} & (
  /** The chart with its name above it and its numbers in a table the person opens under it. */
  | { compact?: false; dataLabel: string }
  /**
   * The chart inside a card that already names it, as on the home screen: the name and the table of the numbers are
   * read by screen readers only, so the card holds the plot and nothing more.
   */
  | { compact: true; dataLabel?: never }
)

type ChartFigureProps<TRow> = Pick<ChartProps, 'title' | 'description' | 'dataLabel' | 'compact'> & Omit<DataTableProps<TRow>, 'caption'> & {
  children: ReactNode
}

export function ChartFigure<TRow>({
  title, description, dataLabel, compact = false, children, emptyMessage, ...tableProps
}: ChartFigureProps<TRow>): ReactElement {
  const captionId = useId()
  const descriptionId = description ? `${captionId}-description` : undefined

  return (
    <Box component="figure" aria-labelledby={captionId} aria-describedby={descriptionId} sx={{ m: 0, minWidth: 0, position: compact ? 'relative' : undefined }}>
      <Box component="figcaption" id={captionId} sx={compact ? visuallyHidden : undefined}>{title}</Box>
      {descriptionId && <Box component="p" id={descriptionId} sx={compact ? visuallyHidden : undefined}>{description}</Box>}
      <ChartsLocalizationProvider localeText={emptyMessage === undefined ? undefined : { noData: emptyMessage }}>
        {children}
      </ChartsLocalizationProvider>
      {compact
        ? <DataTable {...tableProps} caption={title} emptyMessage={emptyMessage} screenReaderOnly />
        : (
          <details>
            <summary>{dataLabel}</summary>
            <DataTable {...tableProps} caption={title} emptyMessage={emptyMessage} />
          </details>
        )}
    </Box>
  )
}
