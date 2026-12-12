import type { ReactElement } from 'react'
import { ChartFigure } from '../chart-figure/ChartFigure'
import type { ChartProps } from '../chart-figure/ChartFigure'
import type { DataTableProps } from '../data-table/DataTable'

type ChartSeries = { id: string; label: string }

type CartesianChartRow = {
  /** A unique category label on the horizontal axis. */
  category: string
  values: Readonly<Partial<Record<string, number | null>>>
}

export type CartesianChartProps = ChartProps & {
  categoryLabel: string
  data: readonly CartesianChartRow[]
  series: readonly ChartSeries[]
}

type CartesianPlotProps = {
  title: string
  desc?: string
  height: number
  axis: { label: string; data: string[] }
  series: readonly (ChartSeries & { data: readonly (number | null)[] })[]
}

type CartesianChartFrameProps = CartesianChartProps & {
  renderPlot: (props: CartesianPlotProps) => ReactElement
}

export function CartesianChart({
  title, description, dataLabel, height = 300, emptyMessage, categoryLabel, data, series, renderPlot,
}: CartesianChartFrameProps): ReactElement {
  const columns: DataTableProps<CartesianChartRow>['columns'] = [
    { id: 'category', header: categoryLabel, rowHeader: true, renderCell: (row) => row.category },
    ...series.map(({ id, label }) => ({
      id: `series-${id}`,
      header: label,
      align: 'right' as const,
      renderCell: (row: CartesianChartRow) => row.values[id],
    })),
  ]

  return (
    <ChartFigure
      title={title}
      description={description}
      dataLabel={dataLabel}
      columns={columns}
      rows={data}
      getRowId={(row) => row.category}
      emptyMessage={emptyMessage}
    >
      {renderPlot({
        title,
        desc: description,
        height,
        axis: { label: categoryLabel, data: data.map((row) => row.category) },
        series: series.map((item) => ({ ...item, data: data.map((row) => row.values[item.id] ?? null) })),
      })}
    </ChartFigure>
  )
}
