import { Row } from '../../components/design-system/row/Row'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useMonthSummary } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission } from '../../api/types'
import { useAddress } from '../../app/routing/address'
import { useCurrentUser } from '../../app/session/me'
import { accountFrom, accountText } from '../../components/features/accounts/accountAddress'
import { t } from '../../i18n'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Loading } from '../../components/design-system/loading/Loading'
import { Page } from '../../components/design-system/page/Page'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { monthName, monthOrCurrent, shiftMonth } from '../../lib/dates'
import { formatCents } from '../../lib/money'
import { AccountChips } from '../../components/features/finance/AccountChips'
import { AccountsTabs } from '../../components/features/accounts/AccountsTabs'
import { MonthNav } from '../../components/features/finance/MonthNav'
import { Total } from '../../components/features/finance/Total'
import { MonthSummaryImportCard } from '../../components/features/month-summary/MonthSummaryImportCard'
import { Findings } from '../../components/features/month-summary/Findings'
import { LargestExpensesCard } from '../../components/features/month-summary/LargestExpensesCard'
import { CategoryChangesCard } from '../../components/features/month-summary/CategoryChangesCard'

export { findingText } from '../../components/features/month-summary/FindingItem'

/** How a number of the month stands against the month before, in words. */
export function against(now: number, before: number, month: string): string {
  if (now === before) return t('The same as in {{month}}', { month })
  const amount = formatCents(Math.abs(now - before))
  return now > before ? t('{{amount}} more than in {{month}}', { amount, month }) : t('{{amount}} less than in {{month}}', { amount, month })
}

export function MonthSummaryPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const writes = me.can(Permission.FinanceWrite)
  const address = useAddress()
  const month = monthOrCurrent(address.text('month'))
  const account = accountFrom(address.text('account'))
  const summary = useMonthSummary(month, account)
  const data = summary.data
  const before = monthName(shiftMonth(month, -1))
  // An account the building does not have, as from an old link, would show an empty month: the address drops it.
  const unknown = data !== undefined && account !== null && account !== '' && !data.accounts.includes(account)
  const { change } = address
  useEffect(() => {
    if (unknown) change({ account: null })
  }, [unknown, change])

  return (
    <Page>
      <PageHeader title={t('Summary of the month')}
        description={t('The month in a few lines: what came in, what went out, what changed and what departs from the usual.')} />
      <AccountsTabs current="flow" />
      <MonthNav month={month} onChange={(next) => address.change({ month: next })} />
      <AccountChips accounts={data?.accounts ?? []} chosen={account} onChange={(next) => address.change({ account: accountText(next) })} />

      {summary.isPending && <Loading />}
      {summary.isError && <ErrorNote>{errorMessage(summary.error)}</ErrorNote>}

      {data && data.entries === 0 && (
        <MonthSummaryImportCard writes={writes} />
      )}

      {data && data.entries > 0 && (
        <>
          <Row component="dl" spacing={1.5}>
            <Total sm={4} label={t('Income')} value={formatCents(data.incomeCents)} note={data.previous ? against(data.incomeCents, data.previous.incomeCents, before) : undefined} />
            <Total sm={4} label={t('Expenses')} value={formatCents(data.expenseCents)} note={data.previous ? against(data.expenseCents, data.previous.expenseCents, before) : undefined} />
            <Total sm={4} label={t('Result of the month')} value={formatCents(data.resultCents)} negative={data.resultCents < 0} />
          </Row>

          {writes && data.findings && <Findings month={month} findings={data.findings} parts={data.accounts.length > 0} />}

          <LargestExpensesCard expenses={data.topExpenses} parts={data.accounts.length > 0} />

          <CategoryChangesCard before={before} data={data} />
        </>
      )}
    </Page>
  )
}
