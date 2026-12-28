import { ChartsReferenceLine } from '@mui/x-charts/ChartsReferenceLine'
import { LineChart as MuiLineChart } from '@mui/x-charts/LineChart'
import type { ReactElement } from 'react'
import { CartesianChart } from '../cartesian-chart/CartesianChart'
import type { CartesianChartProps } from '../cartesian-chart/CartesianChart'

export type LineChartProps = CartesianChartProps & {
  /** The colours of a line below zero and from zero up, such as a balance that turns red when it goes negative. */
  splitAtZero?: { below: string; above: string }
  /** The series drawn as a broken line, for what is expected and not yet known, such as a projection. */
  dashed?: readonly string[]
  /** An upright line at one category, with a few words over it, such as "Today". */
  mark?: { category: string; label: string }
  /** Starts the axis of the amounts at zero, for a count; without it the axis follows the amounts, so a small change shows. */
  fromZero?: boolean
  /** Whether each point gets a dot; a line of many points reads better without them. */
  points?: boolean
  /** Joins the points with straight lines, for amounts that change in steps, where a curve would draw what never was. */
  straight?: boolean
  /** Leaves the names of the series out, when there is one series and the card already names it. */
  hideLegend?: boolean
}

export function LineChart({ splitAtZero, dashed = [], mark, fromZero = false, points, straight = false, hideLegend = false, ...props }: LineChartProps): ReactElement {
  const broken: Record<string, { strokeDasharray: string; strokeLinecap: 'round' }> = Object.fromEntries(dashed.map((id) => [`& .MuiLineChart-line[data-series="${id}"]`, { strokeDasharray: '2 5', strokeLinecap: 'round' }]))
  return (
    <CartesianChart {...props} renderPlot={({ axis, yAxis, series, margin, ...plot }) => (
      // The last point sits on the edge of the plot, so a compact chart keeps room there for its label.
      <MuiLineChart {...plot} margin={margin && { ...margin, right: 28 }} hideLegend={hideLegend} xAxis={[{ ...axis, scaleType: 'point' }]}
        series={series.map((item) => ({ ...item, ...(points !== undefined && { showMark: points }), ...(straight && { curve: 'linear' as const }) }))}
        yAxis={[{
          ...yAxis[0],
          ...(fromZero && { min: 0, tickMinStep: 1 }),
          ...(splitAtZero && { colorMap: { type: 'piecewise' as const, thresholds: [0], colors: [splitAtZero.below, splitAtZero.above] } }),
        }]}
        sx={broken}>
        {mark && axis.data.includes(mark.category) && (
          <ChartsReferenceLine x={mark.category} label={mark.label} labelAlign="start" lineStyle={{ stroke: 'var(--mui-palette-text-primary)' }}
            labelStyle={{ fill: 'var(--mui-palette-text-primary)', fontSize: 12, fontWeight: 600 }} />
        )}
      </MuiLineChart>
    )} />
  )
}
