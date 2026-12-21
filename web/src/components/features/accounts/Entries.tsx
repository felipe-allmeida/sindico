import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import type { Theme } from '@mui/material/styles'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { useMonthSummary, useStatement } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import { EmptyState } from '../../design-system/empty-state/EmptyState'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Skeleton } from '../../design-system/skeleton/Skeleton'
import { monthName } from '../../../lib/dates'
import { MonthNav } from '../finance/MonthNav'
import { ReceiptLine } from '../finance/ReceiptLine'
import { EntriesCard } from './EntriesCard'
import { EntriesTable } from './EntriesTable'
import { entriesToCheck } from './balance'
import { AccountField } from './FlowFilters'
import { NewEntry } from './NewEntry'
import { moneyOf } from './period'
import { UnitPaymentsCard } from './UnitPaymentsCard'

type EntriesProps = {
  writes: boolean
  adding: boolean
  onCloseNew: () => void
  /** The month shown, as YYYY-MM. */
  month: string
  /** `null` shows every account this person reads and the empty text the general account; an account the month does not have shows them all. */
  account: string | null
  onMonth: (month: string) => void
  onAccount: (account: string | null) => void
}

/** The entries of one month, in a table on a wide screen and a list on a phone, with the receipts of the expenses. */
export function Entries({ writes, adding, onCloseNew, month, account, onMonth, onAccount }: EntriesProps): ReactElement {
  const { t } = useTranslation()
  const wide = useMediaQuery((theme: Theme) => theme.breakpoints.up('md'), { noSsr: true })
  const statement = useStatement(month)
  // Only who records the accounts reads what departs from the usual, marked on each entry it points to.
  const toCheck = entriesToCheck(useMonthSummary(month, null, writes).data)
  const accounts = statement.data?.accounts ?? []
  const chosen = account !== null && (account === '' || accounts.includes(account)) ? account : null
  const entries = (statement.data?.entries ?? []).filter((entry) => chosen === null || entry.account === chosen)
  // What the units paid reaches who does not record the accounts as one sum, never payment by payment.
  const paid = (statement.data?.unitPayments ?? []).filter((sum) => chosen === null || sum.account === chosen)
  const units = { count: paid.reduce((n, sum) => n + sum.count, 0), cents: paid.reduce((n, sum) => n + sum.cents, 0) }
  const money = statement.data && moneyOf(statement.data, chosen)

  return (
    <>
      {adding && <NewEntry accounts={accounts} onClose={onCloseNew} />}

      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 1.5 }}>
        {accounts.length > 0 && <Box sx={{ flex: { xs: '1 1 100%', sm: '0 1 240px' }, minWidth: 0 }}><AccountField accounts={accounts} account={chosen} onChange={onAccount} /></Box>}
        <MonthNav month={month} onChange={onMonth} />
      </Box>

      {statement.isPending && <Skeleton rows={5} label={t('Loading the entries…')} />}
      {statement.isError && <ErrorNote>{errorMessage(statement.error)}</ErrorNote>}
      {money && <ReceiptLine expenses={money.expenses} withReceipt={money.withReceipt} percent={money.expenses === 0 ? null : Math.floor((money.withReceipt * 100) / money.expenses)} />}
      {units.count > 0 && <UnitPaymentsCard units={units} />}
      {statement.data && entries.length === 0 && units.count === 0 && <EmptyState>{t('No entries in this month.')}</EmptyState>}
      {statement.data && entries.length > 0 && (
        <>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('{{count}} entries in {{month}}', { count: entries.length, month: monthName(month) })}</Typography>
          {wide
            ? <EntriesTable entries={entries} writes={writes} parts={accounts.length > 0} toCheck={toCheck} />
            : <EntriesCard entries={entries} writes={writes} accounts={accounts} toCheck={toCheck} />}
        </>
      )}
    </>
  )
}
