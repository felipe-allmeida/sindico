import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import type { Theme } from '@mui/material/styles'
import { useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { useFinancePanel, useStatements } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { AccountPosition } from '../../../api/types'
import { BarChart } from '../../design-system/bar-chart/BarChart'
import { Card } from '../../design-system/card/Card'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Row } from '../../design-system/row/Row'
import { Skeleton } from '../../design-system/skeleton/Skeleton'
import { fullDate } from '../../../lib/dates'
import { formatCents } from '../../../lib/money'
import { MissingStatementCard } from '../finance-panel/MissingStatementCard'
import { Figure } from './Figure'
import { AccountField, FilterLine, PeriodFields } from './FlowFilters'
import { MonthsCard } from './MonthsCard'
import { shortCents, sumOf } from './money'
import { moneyOf, monthsBetween, presetRange, shortMonth, type Period } from './period'

/** Where an account stands in the last statement, or all of them added up when no account is chosen. */
function positionOf(accounts: AccountPosition[], account: string | null): AccountPosition | null {
  if (account !== null) return accounts.find((a) => a.account === account) ?? null
  if (accounts.length === 0) return null
  const dates = accounts.map((a) => a.balanceOn).filter((date): date is string => date !== null).sort()
  return {
    account: '', balanceOn: dates.at(-1) ?? null, balanceCents: sumOf(accounts, (a) => a.balanceCents), reserveFundCents: sumOf(accounts, (a) => a.reserveFundCents),
    eventsFundCents: sumOf(accounts, (a) => a.eventsFundCents), delinquencyCents: sumOf(accounts, (a) => a.delinquencyCents),
  }
}

type CashFlowProps = {
  writes: boolean
}

/** The money of a period in one page: the balance of the last statement, what came in and went out, and each month. */
export function CashFlow({ writes }: CashFlowProps): ReactElement {
  const { t } = useTranslation()
  const wide = useMediaQuery((theme: Theme) => theme.breakpoints.up('md'), { noSsr: true })
  const [period, setPeriod] = useState<Period>('year')
  const [range, setRange] = useState(() => presetRange('year'))
  // null shows every account this person reads; '' is the general account.
  const [account, setAccount] = useState<string | null>(null)
  const months = monthsBetween(...(period === 'custom' ? range : presetRange(period)))
  const queries = useStatements(months)
  const panel = useFinancePanel()

  const statements = queries.flatMap((query) => (query.data ? [query.data] : []))
  const loading = queries.some((query) => query.isPending) || panel.isPending
  const failed = queries.find((query) => query.isError)?.error ?? (panel.isError ? panel.error : null)
  const accounts = statements.at(-1)?.accounts ?? []
  const chosen = account !== null && (account === '' || accounts.includes(account)) ? account : null
  const money = statements.map((statement) => moneyOf(statement, chosen))
  const total = (pick: (m: (typeof money)[number]) => number) => money.reduce((sum, m) => sum + pick(m), 0)
  const income = total((m) => m.incomeCents)
  const expense = total((m) => m.expenseCents)
  const result = total((m) => m.resultCents)
  const position = positionOf(panel.data?.accounts ?? [], chosen)
  const balance = position?.balanceCents ?? null
  const funds = position && [
    { label: t('Reserve fund'), cents: position.reserveFundCents },
    { label: t('Events fund'), cents: position.eventsFundCents },
    { label: t('Late fees owed'), cents: position.delinquencyCents },
  ].filter((fund): fund is { label: string; cents: number } => fund.cents !== null)

  const choosePeriod = (next: Period) => {
    // Choosing the months by hand starts from the months already on the screen.
    if (next === 'custom' && period !== 'custom') setRange(presetRange(period))
    setPeriod(next)
  }

  return (
    <>
      <FilterLine>
        <AccountField accounts={accounts} account={chosen} onChange={setAccount} />
        <PeriodFields period={period} onPeriod={choosePeriod} from={range[0]} to={range[1]} onRange={(from, to) => setRange([from, to])} />
      </FilterLine>

      {failed && <ErrorNote>{errorMessage(failed)}</ErrorNote>}
      {loading && !failed && <Skeleton rows={4} label={t('Loading the accounts…')} />}

      {!loading && !failed && (
        <>
          {panel.data?.lastImportAt === null && <MissingStatementCard writes={writes} />}

          <Row component="dl" spacing={1.5}>
            <Figure main xs={12} label={t('Balance')} value={balance === null ? '—' : shortCents(balance)} full={balance === null ? undefined : formatCents(balance)}
              negative={balance !== null && balance < 0}
              note={position?.balanceOn ? t('Statement up to {{date}}', { date: fullDate(position.balanceOn) }) : t('No statement imported yet')} />
            <Figure label={t('Income')} value={shortCents(income)} full={formatCents(income)} />
            <Figure label={t('Expenses')} value={shortCents(expense)} full={formatCents(expense)} />
            <Figure xs={12} label={t('Result of the period')} value={shortCents(result)} full={formatCents(result)} negative={result < 0} />
          </Row>

          {funds && funds.length > 0 && (
            <Box component="dl" sx={{ m: 0, display: 'flex', flexWrap: 'wrap', columnGap: 3, rowGap: 0.5, typography: 'body2' }}>
              {funds.map((fund) => (
                <Box key={fund.label} sx={{ display: 'flex', gap: 0.75 }}>
                  <Box component="dt" sx={{ color: 'text.secondary' }}>{fund.label}</Box>
                  <Box component="dd" sx={{ m: 0, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{formatCents(fund.cents)}</Box>
                </Box>
              ))}
            </Box>
          )}

          {statements.length > 1 && (
            <Card>
              <BarChart title={t('Income and expenses month by month')} dataLabel={t('See the numbers')} categoryLabel={t('Month')} height={220}
                series={[{ id: 'income', label: t('Income') }, { id: 'expense', label: t('Expenses') }]}
                data={statements.map((statement, i) => ({
                  category: shortMonth(statement.month),
                  values: { income: Math.round(money[i]!.incomeCents / 100), expense: Math.round(money[i]!.expenseCents / 100) },
                }))} />
            </Card>
          )}

          <MonthsCard statements={statements} account={chosen} wide={wide} />

          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {t('The numbers come from the entries and from the statements of the administrator: the system does not move money and does not charge anyone.')}
          </Typography>
        </>
      )}
    </>
  )
}
