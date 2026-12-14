import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useStatement } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { Button } from '../../components/design-system/button/Button'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Loading } from '../../components/design-system/loading/Loading'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { Page } from '../../components/design-system/page/Page'
import { currentMonth } from '../../lib/dates'
import { totalsOf } from '../../lib/money'
import { AccountChips } from '../../components/features/finance/AccountChips'
import { FinanceLinks } from '../../components/features/finance/FinanceLinks'
import { MonthNav } from '../../components/features/finance/MonthNav'
import { NewEntry } from '../../components/features/accounts/NewEntry'
import { Totals } from '../../components/features/accounts/Totals'
import { UnitPaymentsCard } from '../../components/features/accounts/UnitPaymentsCard'
import { EntriesCard } from '../../components/features/accounts/EntriesCard'

export function AccountsPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const writes = me.can(Permission.FinanceWrite)
  const [month, setMonth] = useState(currentMonth())
  const [adding, setAdding] = useState(false)
  const statement = useStatement(month)
  // null shows every account this person reads; '' is the general account.
  const [account, setAccount] = useState<string | null>(null)
  const accounts = statement.data?.accounts ?? []
  const chosen = account !== null && (account === '' || accounts.includes(account)) ? account : null
  const entries = (statement.data?.entries ?? []).filter((entry) => chosen === null || entry.account === chosen)
  // What the units paid reaches who does not record the accounts as one sum, never payment by payment.
  const paid = (statement.data?.unitPayments ?? []).filter((sum) => chosen === null || sum.account === chosen)
  const units = { count: paid.reduce((n, sum) => n + sum.count, 0), cents: paid.reduce((n, sum) => n + sum.cents, 0) }

  return (
    <Page>
      <PageHeader title={t('Accounts')} description={<>
        {t('What came in and what went out, with the receipt of each expense. Everyone in the building sees this screen.')}
        {accounts.length > 0 && !writes && ' ' + t('You see the general account and the account of your part of the building.')}
      </>}>
        {writes && !adding && <Button variant="contained" onClick={() => setAdding(true)}>{t('Add entry')}</Button>}
      </PageHeader>
      <FinanceLinks />

      {adding && <NewEntry accounts={accounts} onClose={() => setAdding(false)} />}

      <MonthNav month={month} onChange={setMonth} />

      {statement.isPending && <Loading />}
      {statement.isError && <ErrorNote>{errorMessage(statement.error)}</ErrorNote>}
      <AccountChips accounts={accounts} chosen={chosen} onChange={setAccount} />
      {statement.data && <Totals statement={chosen === null ? statement.data : { ...statement.data, ...withUnits(totalsOf(entries), units.cents) }} />}
      {units.count > 0 && (
        <UnitPaymentsCard units={units} />
      )}
      {statement.data && entries.length === 0 && units.count === 0 && <EmptyState>{t('No entries in this month.')}</EmptyState>}
      {statement.data && entries.length > 0 && (
        <EntriesCard entries={entries} writes={writes} accounts={accounts} />
      )}
    </Page>
  )
}

/** Adds what the units paid to the totals worked out from the entries listed. */
function withUnits<T extends { incomeCents: number; resultCents: number }>(totals: T, cents: number): T {
  return { ...totals, incomeCents: totals.incomeCents + cents, resultCents: totals.resultCents + cents }
}
