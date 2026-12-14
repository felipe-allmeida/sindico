import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { AccountPosition } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { Numbers } from './Numbers'

/** The sum of a number over the accounts that have it, or nothing when no account has it. */
export function sumOf(accounts: AccountPosition[], pick: (account: AccountPosition) => number | null): number | null {
  const values = accounts.map(pick).filter((value): value is number => value !== null)
  return values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0)
}

type AllAccountsCardProps = {
  accounts: AccountPosition[]
}

export function AllAccountsCard({ accounts }: AllAccountsCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Card title={t('All accounts together')}>
      <Numbers position={{
        account: '', balanceOn: null, balanceCents: sumOf(accounts, (a) => a.balanceCents), reserveFundCents: sumOf(accounts, (a) => a.reserveFundCents),
        eventsFundCents: sumOf(accounts, (a) => a.eventsFundCents), delinquencyCents: sumOf(accounts, (a) => a.delinquencyCents),
      }} />
    </Card>
  )
}
