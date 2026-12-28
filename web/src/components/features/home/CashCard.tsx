import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { Card } from '../../design-system/card/Card'
import { LineChart } from '../../design-system/line-chart/LineChart'
import { chartColor } from '../../design-system/pie-chart/PieChart'
import { Skeleton } from '../../design-system/skeleton/Skeleton'
import { shortDate } from '../../../lib/dates'
import { shortMonth } from '../accounts/period'
import type { CashLine, Flow } from './cash'
import { compactCents } from './home'

type CashCardProps = {
  /** What came in and went out in the period; nothing while it is on its way. */
  flow: Flow | undefined
  /** The balance along the period; nothing when no statement told a balance that reaches it. */
  line: CashLine | null
}

/**
 * The cash of the building in the period: what came in and went out, and the balance day by day up to the last
 * statement, with what is expected from there on as a broken line. The comparison month by month stays in the accounts.
 */
export function CashCard({ flow, line }: CashCardProps): ReactElement {
  const { t } = useTranslation()
  const name = (day: string) => (line?.monthly ? shortMonth(day.slice(0, 7)) : shortDate(day))
  const projects = line?.points.some((point) => point.projectedCents !== null && point.balanceCents === null) ?? false
  const reais = (cents: number | null) => (cents === null ? null : Math.round(cents / 100))

  return (
    <Card title={t('Cash of the building')} action={{ label: t('Open accounts'), to: '/accounts' }}>
      {!flow && <Skeleton rows={3} />}
      {flow && (
        <Box component="dl" sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2.5, rowGap: 0.5, m: 0, mb: 1 }}>
          {[[t('Came in'), flow.incomeCents], [t('Went out'), flow.expenseCents]].map(([label, cents]) => (
            <Box key={label} sx={{ display: 'flex', gap: 0.75, alignItems: 'baseline' }}>
              <Typography component="dt" variant="body2" sx={{ color: 'text.secondary' }}>{label}</Typography>
              <Typography component="dd" variant="body2" sx={{ m: 0, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{compactCents(cents as number)}</Typography>
            </Box>
          ))}
        </Box>
      )}
      {flow && !line && <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('No statement told a balance in this period, so there is no line of the balance to draw.')}</Typography>}
      {line && (
        <LineChart compact straight height={240} points={false}
          title={t('Balance of the accounts along the period, in reais')}
          categoryLabel={line.monthly ? t('Month') : t('Day')}
          formatValue={(value) => compactCents(value * 100)}
          series={[
            { id: 'balance', label: t('Statement up to {{date}}', { date: shortDate(line.statementDay) }), color: chartColor('blue') },
            ...(projects ? [{ id: 'projected', label: t('Projection, by the mean of 3 months'), color: chartColor('blue') }] : []),
          ]}
          dashed={['projected']}
          mark={line.today ? { category: name(line.today), label: line.monthly ? t('Today') : t('Today, {{date}}', { date: shortDate(line.today) }) } : undefined}
          data={line.points.map((point) => ({ category: name(point.day), values: { balance: reais(point.balanceCents), ...(projects && { projected: reais(point.projectedCents) }) } }))}
        />
      )}
    </Card>
  )
}
