import { PieChart as MuiPieChart } from '@mui/x-charts/PieChart'
import type { ReactElement } from 'react'
import { ChartFigure } from '../chart-figure/ChartFigure'
import type { ChartProps } from '../chart-figure/ChartFigure'
import type { DataTableProps } from '../data-table/DataTable'

type PieChartItem = { id: string; label: string; value: number }

export type PieChartProps = ChartProps & {
  categoryLabel: string
  valueLabel: string
  data: readonly PieChartItem[]
}

export function PieChart({
  title, description, dataLabel, height = 300, emptyMessage, categoryLabel, valueLabel, data,
}: PieChartProps): ReactElement {
  const columns: DataTableProps<PieChartItem>['columns'] = [
    { id: 'category', header: categoryLabel, rowHeader: true, renderCell: (row) => row.label },
    { id: 'value', header: valueLabel, align: 'right', renderCell: (row) => row.value },
  ]

  return (
    <ChartFigure
      title={title}
      description={description}
      dataLabel={dataLabel}
      columns={columns}
      rows={data}
      getRowId={(row) => row.id}
      emptyMessage={emptyMessage}
    >
      <MuiPieChart title={title} desc={description} height={height} series={[{ data: [...data] }]} />
    </ChartFigure>
  )
}
