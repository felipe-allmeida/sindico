import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useTheme, type Theme } from '@mui/material/styles'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { useFinancePanel, useMonthSummaries, useStatements } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { AccountPosition } from '../../../api/types'
import { BarChart } from '../../design-system/bar-chart/BarChart'
import { Card } from '../../design-system/card/Card'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { LineChart } from '../../design-system/line-chart/LineChart'
import { Link } from '../../design-system/link/Link'
import { Row } from '../../design-system/row/Row'
import { Skeleton } from '../../design-system/skeleton/Skeleton'
import { fullDate } from '../../../lib/dates'
import { formatCents } from '../../../lib/money'
import { MissingStatementCard } from '../finance-panel/MissingStatementCard'
import { summaryAddress } from './accountAddress'
import { balancesOf, toCheckOf } from './balance'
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
  period: Period
  /** The first and the last month, as YYYY-MM, used when the person chooses the months. */
  range: [string, string]
  /** `null` shows every account this person reads and the empty text the general account; an account the statements do not have shows them all. */
  account: string | null
  /** A new period and, when the person starts choosing the months, the months it starts from. */
  onPeriod: (period: Period, range?: [string, string]) => void
  onRange: (range: [string, string]) => void
  onAccount: (account: string | null) => void
}

/** The money of a period in one page: the balance of the last statement, what came in and went out, and each month. */
export function CashFlow({ writes, period, range, account, onPeriod, onRange, onAccount }: CashFlowProps): ReactElement {
  const { t } = useTranslation()
  const theme = useTheme()
  const wide = useMediaQuery((theme: Theme) => theme.breakpoints.up('md'), { noSsr: true })
  const months = monthsBetween(...(period === 'custom' ? range : presetRange(period)))
  const queries = useStatements(months)
  const panel = useFinancePanel()
  // Only who records the accounts reads what departs from the usual.
  const summaries = useMonthSummaries(months, writes)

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
  const balances = balancesOf(statements.map((statement) => statement.month), money.map((m) => m.resultCents), balance, position?.balanceOn ?? null)
  // The summaries are asked for only when the person records the accounts, so for anyone else they never arrive.
  const checking = summaries.every((query) => query.data !== undefined)
  const toCheck = checking ? toCheckOf(summaries.map((query) => query.data), chosen) : new Map<string, number>()
  const checks = [...toCheck.values()].reduce((sum, n) => sum + n, 0)
  const lastToCheck = [...toCheck.keys()].at(-1)
  const funds = position && [
    { label: t('Reserve fund'), cents: position.reserveFundCents },
    { label: t('Events fund'), cents: position.eventsFundCents },
    { label: t('Late fees owed'), cents: position.delinquencyCents },
  ].filter((fund): fund is { label: string; cents: number } => fund.cents !== null)
  const palette = (theme.vars ?? theme).palette

  // Choosing the months by hand starts from the months already on the screen.
  const choosePeriod = (next: Period) => onPeriod(next, next === 'custom' && period !== 'custom' ? presetRange(period) : undefined)

  return (
    <>
      <FilterLine>
        <AccountField accounts={accounts} account={chosen} onChange={onAccount} />
        <PeriodFields period={period} onPeriod={choosePeriod} from={range[0]} to={range[1]} onRange={(from, to) => onRange([from, to])} wide={wide} />
      </FilterLine>

      {failed && <ErrorNote>{errorMessage(failed)}</ErrorNote>}
      {loading && !failed && <Skeleton rows={4} label={t('Loading the accounts…')} />}

      {!loading && !failed && (
        <>
          {panel.data?.lastImportAt === null && <MissingStatementCard writes={writes} />}

          <Row component="dl" spacing={1.5}>
            <Figure main xs={12} md={checking ? 4 : 3} xl={checking ? 4 : undefined} label={t('Balance')}
              value={balance === null ? '—' : shortCents(balance)} full={balance === null ? undefined : formatCents(balance)}
              negative={balance !== null && balance < 0}
              note={position?.balanceOn ? t('Statement up to {{date}}', { date: fullDate(position.balanceOn) }) : t('No statement imported yet')} />
            <Figure md={checking ? 4 : 3} xl={checking ? 2 : undefined} label={t('Income')} value={shortCents(income)} full={formatCents(income)} />
            <Figure md={checking ? 4 : 3} xl={checking ? 2 : undefined} label={t('Expenses')} value={shortCents(expense)} full={formatCents(expense)} />
            <Figure xs={checking ? 6 : 12} md={checking ? 6 : 3} xl={checking ? 2 : undefined} label={t('Result of the period')}
              value={shortCents(result)} full={formatCents(result)} negative={result < 0} />
            {checking && (
              <Figure md={6} xl={2} label={t('To check')} value={String(checks)} warn={checks > 0}
                note={lastToCheck
                  ? <Link to={summaryAddress(lastToCheck, chosen)}>{t('Open the summary of {{month}}', { month: shortMonth(lastToCheck) })}</Link>
                  : t('Nothing departs from the usual')} />
            )}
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
              {balances
                ? (
                  <LineChart title={t('Balance at the end of each month')} dataLabel={t('See the numbers')} categoryLabel={t('Month')} height={220}
                    description={t('Worked out from the balance of the last statement and what each month left.')}
                    series={[{ id: 'balance', label: t('Balance'), color: palette.text.primary }]}
                    splitAtZero={{ below: palette.error.main, above: palette.text.primary }}
                    formatValue={(value) => shortCents(value * 100)}
                    data={statements.map((statement, i) => ({ category: shortMonth(statement.month), values: { balance: Math.round(balances[i]! / 100) } }))} />
                )
                : (
                  <BarChart title={t('Income and expenses month by month')} dataLabel={t('See the numbers')} categoryLabel={t('Month')} height={220}
                    series={[{ id: 'income', label: t('Income'), color: palette.primary.main }, { id: 'expense', label: t('Expenses'), color: palette.text.secondary }]}
                    data={statements.map((statement, i) => ({
                      category: shortMonth(statement.month),
                      values: { income: Math.round(money[i]!.incomeCents / 100), expense: Math.round(money[i]!.expenseCents / 100) },
                    }))} />
                )}
            </Card>
          )}

          <MonthsCard statements={statements} account={chosen} wide={wide} balances={balances} toCheck={toCheck} />

          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {t('The numbers come from the entries and from the statements of the administrator: the system does not move money and does not charge anyone.')}
          </Typography>
        </>
      )}
    </>
  )
}
