import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { DataTable } from '../../components/design-system/data-table/DataTable'
import { monthName } from '../../lib/dates'
import { formatCents } from '../../lib/money'
import { drawnBalanceCents, drawnExpenses, drawnMonths, type DrawnMonth } from './features'

// The tallest bar leaves a little of the drawing free above it.
const top = Math.max(...drawnMonths.flatMap(({ incomeCents, expenseCents }) => [incomeCents, expenseCents])) * 1.05
const share = (cents: number): string => `${(cents / top) * 100}%`
/** Whole reais, because the drawn amounts have no cents. */
const reais = (cents: number): string => formatCents(cents).replace(/,00$/, '')
const income = 'accent.blue.main'
const expense = 'text.secondary'
const columns = `repeat(${drawnMonths.length}, minmax(0, 1fr))`

/** The balance and the income and expenses of six months, drawn as bars; pointing at a month shows its amounts. */
export function CashFlow({ height = 150 }: { height?: number }): ReactElement {
  const { t } = useTranslation()
  const [current, setCurrent] = useState(drawnMonths.length - 1)
  const month = drawnMonths[current]!
  const amounts = ({ incomeCents, expenseCents }: DrawnMonth): string =>
    t('{{income}} came in, {{expenses}} went out', { income: reais(incomeCents), expenses: reais(expenseCents) })
  return (
    <Box>
      <Typography variant="caption" component="p" color="text.secondary">{t('Balance of the accounts')}</Typography>
      <Typography variant="display" component="p" sx={{ fontWeight: 500 }}>{reais(drawnBalanceCents)}</Typography>
      <Typography variant="caption" component="p" color="text.secondary">{t('Statement up to {{date}}', { date: '30/11/2026' })}</Typography>
      <Stack direction="row" spacing={2} sx={{ mt: 2, mb: 1 }}>
        <Legend colour={income} name={t('Income')} />
        <Legend colour={expense} name={t('Expenses')} />
      </Stack>
      <Box role="img"
        aria-label={`${t('Income and expenses by month')}. ${drawnMonths.map((m) => `${monthName(m.month)}: ${amounts(m)}`).join('; ')}`}
        sx={{ display: 'grid', gridTemplateColumns: columns, height, borderBottom: 1, borderColor: 'divider' }}>
        {drawnMonths.map((m, index) => (
          <Box key={m.month} data-month={m.month} onPointerEnter={() => setCurrent(index)} sx={{
            display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: '2px',
            bgcolor: index === current ? 'background.raised' : undefined,
          }}>
            <Bar cents={m.incomeCents} colour={income} />
            <Bar cents={m.expenseCents} colour={expense} />
          </Box>
        ))}
      </Box>
      <Box aria-hidden sx={{ display: 'grid', gridTemplateColumns: columns, textAlign: 'center', mt: 0.5 }}>
        {drawnMonths.map((m, index) => (
          <Typography key={m.month} variant="caption" sx={index === current ? { fontWeight: 600 } : { color: 'text.secondary' }}>
            {monthName(m.month).slice(0, 3)}
          </Typography>
        ))}
      </Box>
      <Box sx={{ mt: 1, minHeight: 38 }}>
        <Typography variant="caption" component="p" sx={{ fontWeight: 600 }}>{monthName(month.month)}</Typography>
        <Typography variant="caption" component="p" color="text.secondary">{amounts(month)}</Typography>
      </Box>
    </Box>
  )
}

function Bar({ cents, colour }: { cents: number; colour: string }): ReactElement {
  return <Box sx={{ width: '34%', maxWidth: 22, height: share(cents), bgcolor: colour, borderRadius: 0.75, borderBottomLeftRadius: 0, borderBottomRightRadius: 0 }} />
}

function Legend({ colour, name }: { colour: string; name: string }): ReactElement {
  return (
    <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
      <Box aria-hidden sx={{ width: 10, height: 10, borderRadius: 0.75, bgcolor: colour }} />
      <Typography variant="caption" color="text.secondary">{name}</Typography>
    </Stack>
  )
}

/** The amounts of the bars as a table, behind a native disclosure. */
export function CashFlowTable(): ReactElement {
  const { t } = useTranslation()
  return (
    <Box component="details" sx={{ mt: 1 }}>
      <Typography component="summary" variant="body2" sx={{ py: 1, cursor: 'pointer', fontWeight: 600, color: 'primary.main' }}>
        {t('See the numbers')}
      </Typography>
      <Box sx={{ overflowX: 'auto' }}>
        <DataTable caption={t('Income and expenses by month')} rows={drawnMonths} getRowId={(row) => row.month}
          columns={[
            { id: 'month', header: t('Month'), rowHeader: true, renderCell: (row) => monthName(row.month) },
            { id: 'income', header: t('Income'), renderCell: (row) => reais(row.incomeCents) },
            { id: 'expenses', header: t('Expenses'), renderCell: (row) => reais(row.expenseCents) },
            { id: 'result', header: t('Result'), renderCell: (row) => reais(row.incomeCents - row.expenseCents) },
          ]} />
      </Box>
    </Box>
  )
}

/** The largest expenses of the last month, each with a bar in proportion to the first. */
export function LargestExpenses({ count }: { count?: number }): ReactElement {
  const expenses = drawnExpenses()
  const largest = expenses[0]!.cents
  return (
    <Stack component="ul" role="list" spacing={1}>
      {expenses.slice(0, count).map(({ name, cents }) => (
        <Box component="li" key={name}>
          <Stack direction="row" spacing={1.5} sx={{ justifyContent: 'space-between' }}>
            <Typography variant="caption">{name}</Typography>
            <Typography variant="caption" sx={{ fontWeight: 600 }}>{reais(cents)}</Typography>
          </Stack>
          <Box aria-hidden sx={{ height: 5, mt: 0.5, bgcolor: expense, width: `${(cents / largest) * 100}%` }} />
        </Box>
      ))}
    </Stack>
  )
}
