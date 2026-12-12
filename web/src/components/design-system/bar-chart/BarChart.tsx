import { BarChart as MuiBarChart } from '@mui/x-charts/BarChart'
import type { ReactElement } from 'react'
import { CartesianChart } from '../cartesian-chart/CartesianChart'
import type { CartesianChartProps } from '../cartesian-chart/CartesianChart'

export type BarChartProps = CartesianChartProps

export function BarChart(props: BarChartProps): ReactElement {
  return (
    <CartesianChart {...props} renderPlot={({ axis, ...plot }) => (
      <MuiBarChart {...plot} xAxis={[{ ...axis, scaleType: 'band' }]} />
    )} />
  )
}
