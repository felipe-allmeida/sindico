import { LineChart as MuiLineChart } from '@mui/x-charts/LineChart'
import type { ReactElement } from 'react'
import { CartesianChart } from '../cartesian-chart/CartesianChart'
import type { CartesianChartProps } from '../cartesian-chart/CartesianChart'

export type LineChartProps = CartesianChartProps

export function LineChart(props: LineChartProps): ReactElement {
  return (
    <CartesianChart {...props} renderPlot={({ axis, ...plot }) => (
      <MuiLineChart {...plot} xAxis={[{ ...axis, scaleType: 'point' }]} />
    )} />
  )
}
