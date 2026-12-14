import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { useFinancePanel } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission, type AccountPosition } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { Card } from '../../components/design-system/card/Card'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Button } from '../../components/design-system/button/Button'
import { Loading } from '../../components/design-system/loading/Loading'
import { Page } from '../../components/design-system/page/Page'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { fullDate } from '../../lib/dates'
import { accountLabel } from '../../lib/labels'
import { formatCents } from '../../lib/money'
import { FinanceLinks } from '../../components/features/finance/FinanceLinks'
import { Total } from '../../components/features/finance/Total'

/** The sum of a number over the accounts that have it, or nothing when no account has it. */
export function sumOf(accounts: AccountPosition[], pick: (account: AccountPosition) => number | null): number | null {
  const values = accounts.map(pick).filter((value): value is number => value !== null)
  return values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0)
}

const hasNumbers = (account: AccountPosition) =>
  account.balanceCents !== null || account.reserveFundCents !== null || account.eventsFundCents !== null || account.delinquencyCents !== null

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
        <Card>
          <EmptyState action={writes && <Button variant="contained" to="/accounts/import">{t('Import statement')}</Button>}>
            {writes
              ? t('No statement was imported yet. Import the Excel file of the administrator and the balance of each account shows here.')
              : t('No statement was imported yet. The balance of each account shows here when the team imports one.')}
          </EmptyState>
        </Card>
      )}

      {imported !== null && several && (
        <Card title={t('All accounts together')}>
          <Numbers position={{
            account: '', balanceOn: null, balanceCents: sumOf(accounts, (a) => a.balanceCents), reserveFundCents: sumOf(accounts, (a) => a.reserveFundCents),
            eventsFundCents: sumOf(accounts, (a) => a.eventsFundCents), delinquencyCents: sumOf(accounts, (a) => a.delinquencyCents),
          }} />
        </Card>
      )}

      {imported !== null && accounts.map((account) => (
        <Card key={account.account} title={accountLabel(account.account)}
          action={account.balanceOn ? <Typography variant="caption" sx={{ color: 'text.secondary' }}>{t('Statement up to {{date}}', { date: fullDate(account.balanceOn) })}</Typography> : undefined}>
          {hasNumbers(account)
            ? <Numbers position={account} />
            : <EmptyState>{t('No statement of this account was imported yet.')}</EmptyState>}
        </Card>
      ))}

      {imported !== null && (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {t('These numbers are read from the statements of the administrator: the system does not move money and does not charge anyone. Last statement imported on {{date}}.', { date: fullDate(imported.slice(0, 10)) })}
        </Typography>
      )}
    </Page>
  )
}

function Numbers({ position }: { position: AccountPosition }) {
  const { t } = useTranslation()
  const shown = (cents: number | null) => (cents === null ? '—' : formatCents(cents))
  const missing = (cents: number | null) => (cents === null ? t('Not informed in the statement') : undefined)
  return (
    <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: { xs: 'repeat(1, minmax(0, 1fr))', sm: 'repeat(2, minmax(0, 1fr))', xl: 'repeat(4, minmax(0, 1fr))' }, gap: 1.5 }}>
      <Total label={t('Balance')} value={shown(position.balanceCents)} negative={(position.balanceCents ?? 0) < 0} note={missing(position.balanceCents)} />
      <Total label={t('Reserve fund')} value={shown(position.reserveFundCents)} note={missing(position.reserveFundCents)} />
      <Total label={t('Events fund')} value={shown(position.eventsFundCents)} note={missing(position.eventsFundCents)} />
      <Total label={t('Late fees owed')} value={shown(position.delinquencyCents)} note={missing(position.delinquencyCents) ?? t('As informed by the administrator')} />
    </Box>
  )
}
