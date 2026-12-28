import type { ReactElement } from 'react'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import type { DayRange, Ticket } from '../../../api/types'
import { shortDate } from '../../../lib/dates'
import { Card } from '../../design-system/card/Card'
import { LineChart } from '../../design-system/line-chart/LineChart'
import { chartColor } from '../../design-system/pie-chart/PieChart'
import { shortMonth } from '../accounts/period'
import { openAtEndOf, weekEnds } from './home'
import { byMonth, monthEnd, shiftDay } from './period'

type OpenRequestsCardProps = {
  tickets: readonly Ticket[]
  /** The period of the screen; the line ends on its last day. */
  range: DayRange
}

/** The last day of each of the twelve months that end with the period. */
function monthEnds(last: string): string[] {
  const ends = [last]
  while (ends.length < 12) ends.unshift(shiftDay(`${ends[0]!.slice(0, 7)}-01`, -1))
  return ends.map((day) => (day === last ? day : monthEnd(day)))
}

/**
 * How many requests waited for a solution at the end of each of the last eight weeks of the period, or of each of
 * twelve months when the period is a long one: whether the queue grows or shrinks.
 */
export function OpenRequestsCard({ tickets, range }: OpenRequestsCardProps): ReactElement {
  const { t } = useTranslation()
  const monthly = byMonth(range)
  const days = monthly ? monthEnds(range.to) : weekEnds(range.to)
  const counts = openAtEndOf(tickets, days)

  return (
    <Card title={t('Requests still open')} action={{ label: t('See requests'), to: '/tickets' }}>
      <LineChart compact straight hideLegend fromZero height={200}
        title={monthly ? t('Requests waiting for a solution at the end of each month') : t('Requests waiting for a solution at the end of each week')}
        categoryLabel={monthly ? t('Month') : t('Week ending on')}
        series={[{ id: 'open', label: t('Requests still open'), color: chartColor('blue') }]}
        data={days.map((day, index) => ({ category: monthly ? shortMonth(day.slice(0, 7)) : shortDate(day), values: { open: counts[index]! } }))} />
      <Typography variant="caption" component="p" sx={{ mt: 1, color: 'text.secondary' }}>
        {monthly ? t('How many waited for a solution at the end of each month.') : t('How many waited for a solution at the end of each week.')}
      </Typography>
    </Card>
  )
}
