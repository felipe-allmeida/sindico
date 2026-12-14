import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { useFinancePanel } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Loading } from '../../components/design-system/loading/Loading'
import { Page } from '../../components/design-system/page/Page'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { fullDate } from '../../lib/dates'
import { FinanceLinks } from '../../components/features/finance/FinanceLinks'
import { hasNumbers } from '../../components/features/finance-panel/financePanel'
import { MissingStatementCard } from '../../components/features/finance-panel/MissingStatementCard'
import { AllAccountsCard } from '../../components/features/finance-panel/AllAccountsCard'
import { AccountPositionCard } from '../../components/features/finance-panel/AccountPositionCard'

export { sumOf } from '../../components/features/finance-panel/AllAccountsCard'

export function FinancePanelPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const writes = me.can(Permission.FinanceWrite)
  const panel = useFinancePanel()
  const accounts = panel.data?.accounts ?? []
  const imported = panel.data?.lastImportAt ?? null
  const several = accounts.filter(hasNumbers).length > 1

  return (
    <Page>
      <PageHeader title={t('Accounts')}
        description={t('Where each account stands: balance, funds and late fees, as the administrator informed in the last statement.')} />
      <FinanceLinks />

      {panel.isPending && <Loading />}
      {panel.isError && <ErrorNote>{errorMessage(panel.error)}</ErrorNote>}

      {panel.data && imported === null && (
        <MissingStatementCard writes={writes} />
      )}

      {imported !== null && several && (
        <AllAccountsCard accounts={accounts} />
      )}

      {imported !== null && accounts.map((account) => (
        <AccountPositionCard key={account.account} account={account} />
      ))}

      {imported !== null && (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {t('These numbers are read from the statements of the administrator: the system does not move money and does not charge anyone. Last statement imported on {{date}}.', { date: fullDate(imported.slice(0, 10)) })}
        </Typography>
      )}
    </Page>
  )
}
