import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { Draw, Reservation } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { List } from '../../design-system/list/List'
import { ListItem } from '../../design-system/list-item/ListItem'
import { EmptyState } from '../../design-system/empty-state/EmptyState'
import { Line } from './Line'

type PendingBookingsCardProps = {
  waiting: Reservation[]
  context: (reservation: Reservation) => { rivals: number; draw: Draw | undefined }
}

export function PendingBookingsCard({ waiting, context }: PendingBookingsCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Card title={t('Waiting for approval')}>
      {waiting.length === 0
        ? <EmptyState>{t('No booking is waiting.')}</EmptyState>
        : <List dividers>{waiting.map((r) => <ListItem key={r.id}><Line reservation={r} team {...context(r)} /></ListItem>)}</List>}
    </Card>
  )
}
