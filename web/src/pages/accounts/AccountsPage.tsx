import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Permission } from '../../api/types'
import { useAddress } from '../../app/routing/address'
import { useCurrentUser } from '../../app/session/me'
import { Button } from '../../components/design-system/button/Button'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { Page } from '../../components/design-system/page/Page'
import { accountFrom, accountText } from '../../components/features/accounts/accountAddress'
import { AccountsTabs } from '../../components/features/accounts/AccountsTabs'
import { CashFlow } from '../../components/features/accounts/CashFlow'
import { Entries } from '../../components/features/accounts/Entries'
import { periods, type Period } from '../../components/features/accounts/period'
import { monthOrCurrent } from '../../lib/dates'

/**
 * The accounts: the cash flow of a period, or the entries of a month when the address asks for them. The address keeps
 * the account, the period or the months chosen and the month of the entries, so a reload or a shared link opens the same.
 */
export function AccountsPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const writes = me.can(Permission.FinanceWrite)
  const address = useAddress()
  const tab = address.oneOf('tab', ['flow', 'entries'], 'flow')
  const account = accountFrom(address.text('account'))
  const onAccount = (next: string | null) => address.change({ account: accountText(next) })
  // This year is the period of a clean address; the months chosen by hand stay in it only with the period chosen by hand.
  const onPeriod = (next: Period, range?: [string, string]) => address.change({ period: next === 'year' ? null : next, from: range?.[0], to: range?.[1] })
  const [adding, setAdding] = useState(false)

  return (
    <Page>
      <PageHeader title={t('Accounts')} description={t('What came in and what went out, with the receipt of each expense. Everyone in the building sees this screen.')}>
        {tab === 'entries' && writes && !adding && <Button variant="contained" onClick={() => setAdding(true)}>{t('Add entry')}</Button>}
      </PageHeader>
      <AccountsTabs current={tab} />
      {tab === 'flow'
        ? (
          <CashFlow writes={writes} account={account} onAccount={onAccount}
            period={address.oneOf('period', periods, 'year')}
            range={[monthOrCurrent(address.text('from')), monthOrCurrent(address.text('to'))]} onPeriod={onPeriod}
            onRange={([from, to]) => address.change({ from, to })} />
        )
        : (
          <Entries writes={writes} adding={adding} onCloseNew={() => setAdding(false)} account={account} onAccount={onAccount}
            month={monthOrCurrent(address.text('month'))} onMonth={(month) => address.change({ month })} />
        )}
    </Page>
  )
}
