import type { ReactElement } from 'react'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import type { AccountPosition } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { EmptyState } from '../../design-system/empty-state/EmptyState'
import { fullDate } from '../../../lib/dates'
import { accountLabel } from '../../../lib/labels'
import { hasNumbers } from './financePanel'
import { Numbers } from './Numbers'

type AccountPositionCardProps = {
  account: AccountPosition
}

export function AccountPositionCard({ account }: AccountPositionCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Card title={accountLabel(account.account)}
      action={account.balanceOn ? <Typography variant="caption" sx={{ color: 'text.secondary' }}>{t('Statement up to {{date}}', { date: fullDate(account.balanceOn) })}</Typography> : undefined}>
      {hasNumbers(account)
        ? <Numbers position={account} />
        : <EmptyState>{t('No statement of this account was imported yet.')}</EmptyState>}
    </Card>
  )
}
