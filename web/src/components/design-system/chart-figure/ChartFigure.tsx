import Box from '@mui/material/Box'
import { ChartsLocalizationProvider } from '@mui/x-charts/ChartsLocalizationProvider'
import { useId } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { DataTable } from '../data-table/DataTable'
import type { DataTableProps } from '../data-table/DataTable'

export type ChartProps = {
  title: string
  description?: string
  dataLabel: string
  height?: number
  emptyMessage?: string
}

type ChartFigureProps<TRow> = Pick<ChartProps, 'title' | 'description' | 'dataLabel'> & Omit<DataTableProps<TRow>, 'caption'> & {
  children: ReactNode
}

export function ChartFigure<TRow>({
  title, description, dataLabel, children, emptyMessage, ...tableProps
}: ChartFigureProps<TRow>): ReactElement {
  const captionId = useId()
  const descriptionId = description ? `${captionId}-description` : undefined

  return (
    <Box component="figure" aria-labelledby={captionId} aria-describedby={descriptionId} sx={{ m: 0, minWidth: 0 }}>
      <figcaption id={captionId}>{title}</figcaption>
      {descriptionId && <p id={descriptionId}>{description}</p>}
      <ChartsLocalizationProvider localeText={emptyMessage === undefined ? undefined : { noData: emptyMessage }}>
        {children}
      </ChartsLocalizationProvider>
      <details>
        <summary>{dataLabel}</summary>
        <DataTable {...tableProps} caption={title} emptyMessage={emptyMessage} />
      </details>
    </Box>
  )
}
