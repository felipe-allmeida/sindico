import type { ReactElement } from 'react'
import { BarChart, type BarChartProps } from '../../design-system/bar-chart/BarChart'
import { Card } from '../../design-system/card/Card'

type DashboardChartProps = {
  title: string
  action: { label: string; to: string }
  chart: Omit<Extract<BarChartProps, { compact: true }>, 'compact'>
}

export function DashboardChart({ title, action, chart }: DashboardChartProps): ReactElement {
  return (
    <Card title={title} action={action}>
      <BarChart {...chart} compact />
    </Card>
  )
}
