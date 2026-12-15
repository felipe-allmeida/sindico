import type { ReactElement } from 'react'
import { ChartFigure } from '../chart-figure/ChartFigure'
import type { ChartProps } from '../chart-figure/ChartFigure'
import type { DataTableProps } from '../data-table/DataTable'

/** A series of the chart; its colour, when given, says what the series is and never how it stands. */
type ChartSeries = { id: string; label: string; color?: string }

type CartesianChartRow = {
  /** A unique category label on the horizontal axis. */
  category: string
  values: Readonly<Partial<Record<string, number | null>>>
}

export type CartesianChartProps = ChartProps & {
  categoryLabel: string
  data: readonly CartesianChartRow[]
  series: readonly ChartSeries[]
  /** How a value is written on the axis, in the tooltip and in the table, such as reais in a few characters. */
  formatValue?: (value: number) => string
}

type CartesianPlotProps = {
  title: string
  desc?: string
  height: number
  axis: { label?: string; data: string[] }
  yAxis: [{ width: 'auto'; valueFormatter?: (value: number) => string }]
  margin?: { top: number; right: number; bottom: number; left: number }
  slotProps?: { legend: { position: { vertical: 'top'; horizontal: 'start' } } }
  series: readonly (ChartSeries & { data: readonly (number | null)[]; valueFormatter?: (value: number | null) => string })[]
}

type CartesianChartFrameProps = CartesianChartProps & {
  renderPlot: (props: CartesianPlotProps) => ReactElement
}

/** The height of a compact chart: the plot of a card, with no room left over. */
const compactHeight = 180

export function CartesianChart({
  title, description, dataLabel, compact, height, emptyMessage, categoryLabel, data, series, formatValue, renderPlot,
}: CartesianChartFrameProps): ReactElement {
  const columns: DataTableProps<CartesianChartRow>['columns'] = [
    { id: 'category', header: categoryLabel, rowHeader: true, renderCell: (row) => row.category },
    ...series.map(({ id, label }) => ({
      id: `series-${id}`,
      header: label,
      align: 'right' as const,
      renderCell: (row: CartesianChartRow) => {
        const value = row.values[id]
        return value == null || !formatValue ? value : formatValue(value)
      },
    })),
  ]
  // The axis keeps the width its labels need, so a long amount is never cut.
  const yAxis: CartesianPlotProps['yAxis'] = [{ width: 'auto', valueFormatter: formatValue }]

  return (
    <ChartFigure
      title={title}
      description={description}
      {...(compact ? { compact } : { dataLabel })}
      columns={columns}
      rows={data}
      getRowId={(row) => row.category}
      emptyMessage={emptyMessage}
    >
      {renderPlot({
        title,
        desc: description,
        height: height ?? (compact ? compactHeight : 300),
        // In a compact chart the card names what the axes hold, and the legend sits above the plot on the left.
        axis: { label: compact ? undefined : categoryLabel, data: data.map((row) => row.category) },
        yAxis,
        ...(compact && { margin: { top: 8, right: 8, bottom: 0, left: 0 }, slotProps: { legend: { position: { vertical: 'top', horizontal: 'start' } } } }),
        series: series.map((item) => ({
          ...item,
          data: data.map((row) => row.values[item.id] ?? null),
          ...(formatValue && { valueFormatter: (value: number | null) => (value === null ? '' : formatValue(value)) }),
        })),
      })}
    </ChartFigure>
  )
}
