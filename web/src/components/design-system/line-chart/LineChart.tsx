import { LineChart as MuiLineChart } from '@mui/x-charts/LineChart'
import type { ReactElement } from 'react'
import { CartesianChart } from '../cartesian-chart/CartesianChart'
import type { CartesianChartProps } from '../cartesian-chart/CartesianChart'

export type LineChartProps = CartesianChartProps & {
  /** The colours of a line below zero and from zero up, such as a balance that turns red when it goes negative. */
  splitAtZero?: { below: string; above: string }
}

export function LineChart({ splitAtZero, ...props }: LineChartProps): ReactElement {
  return (
    <CartesianChart {...props} renderPlot={({ axis, yAxis, ...plot }) => (
      <MuiLineChart {...plot} xAxis={[{ ...axis, scaleType: 'point' }]}
        yAxis={splitAtZero ? [{ ...yAxis[0], colorMap: { type: 'piecewise', thresholds: [0], colors: [splitAtZero.below, splitAtZero.above] } }] : yAxis} />
    )} />
  )
}
