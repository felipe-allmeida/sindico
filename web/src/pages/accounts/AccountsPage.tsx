import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { Permission } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { Button } from '../../components/design-system/button/Button'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { Page } from '../../components/design-system/page/Page'
import { AccountsTabs } from '../../components/features/accounts/AccountsTabs'
import { CashFlow } from '../../components/features/accounts/CashFlow'
import { Entries } from '../../components/features/accounts/Entries'

/** The accounts: the cash flow of a period, or the entries of a month when the address asks for them. */
export function AccountsPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const writes = me.can(Permission.FinanceWrite)
  const [params] = useSearchParams()
  const tab = params.get('tab') === 'entries' ? 'entries' : 'flow'
  const [adding, setAdding] = useState(false)

  return (
    <Page>
      <PageHeader title={t('Accounts')} description={t('What came in and what went out, with the receipt of each expense. Everyone in the building sees this screen.')}>
        {tab === 'entries' && writes && !adding && <Button variant="contained" onClick={() => setAdding(true)}>{t('Add entry')}</Button>}
      </PageHeader>
      <AccountsTabs current={tab} />
      {tab === 'flow'
        ? <CashFlow writes={writes} />
        : <Entries writes={writes} adding={adding} onCloseNew={() => setAdding(false)} />}
    </Page>
  )
}
