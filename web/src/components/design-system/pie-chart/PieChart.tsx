import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { PieChart as MuiPieChart } from '@mui/x-charts/PieChart'
import type { ReactElement } from 'react'
import type { ChartTone } from '../../../theme/theme'
import { ChartFigure } from '../chart-figure/ChartFigure'
import type { ChartProps } from '../chart-figure/ChartFigure'
import type { DataTableProps } from '../data-table/DataTable'

/** A slice; its tone, when given, says which part it is and never how it stands. */
type PieChartItem = { id: string; label: string; value: number; tone?: ChartTone }

export type PieChartProps = ChartProps & {
  categoryLabel: string
  valueLabel: string
  data: readonly PieChartItem[]
  /** Turns the pie into a ring with a number in the middle and a few words under it, such as "82%" and "without the team". */
  center?: { value: string; label: string }
}

/** The colour of a part of a chart, by the name the theme gives it. */
export const chartColor = (tone: ChartTone): string => `var(--mui-palette-chart-${tone})`

export function PieChart({
  title, description, dataLabel, compact, height = compact ? 200 : 300, emptyMessage, categoryLabel, valueLabel, data, center,
}: PieChartProps): ReactElement {
  const columns: DataTableProps<PieChartItem>['columns'] = [
    { id: 'category', header: categoryLabel, rowHeader: true, renderCell: (row) => row.label },
    { id: 'value', header: valueLabel, align: 'right', renderCell: (row) => row.value },
  ]
  const slices = data.map(({ tone, ...slice }) => (tone ? { ...slice, color: chartColor(tone) } : slice))

  return (
    <ChartFigure
      title={title}
      description={description}
      {...(compact ? { compact } : { dataLabel })}
      columns={columns}
      rows={data}
      getRowId={(row) => row.id}
      emptyMessage={emptyMessage}
    >
      <Box sx={{ position: 'relative' }}>
        <MuiPieChart title={title} desc={description} height={height} hideLegend={compact || center !== undefined}
          margin={center ? { top: 4, right: 4, bottom: 4, left: 4 } : undefined}
          series={[{ data: slices, ...(center && { innerRadius: '68%', paddingAngle: 2, cornerRadius: 2 }) }]} />
        {center && (
          // The words in the middle repeat the table, so a screen reader hears them there.
          <Box aria-hidden sx={{ position: 'absolute', inset: 0, display: 'grid', placeContent: 'center', justifyItems: 'center', pointerEvents: 'none', textAlign: 'center' }}>
            <Typography component="span" variant="headline" sx={{ lineHeight: 1.1, fontVariantNumeric: 'tabular-nums' }}>{center.value}</Typography>
            <Typography component="span" variant="caption" sx={{ color: 'text.secondary' }}>{center.label}</Typography>
          </Box>
        )}
      </Box>
    </ChartFigure>
  )
}
