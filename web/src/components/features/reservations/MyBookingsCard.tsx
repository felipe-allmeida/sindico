import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { Draw, Reservation } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { List } from '../../design-system/list/List'
import { ListItem } from '../../design-system/list-item/ListItem'
import { EmptyState } from '../../design-system/empty-state/EmptyState'
import { Line } from './Line'
import { drawOf } from './reservations'

type MyBookingsCardProps = {
  mine: Reservation[]
  openDraws: Draw[]
}

export function MyBookingsCard({ mine, openDraws }: MyBookingsCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Card title={t('My bookings')}>
      {mine.length === 0
        ? <EmptyState>{t('You have no booking ahead.')}</EmptyState>
        : <List dividers>{mine.map((r) => <ListItem key={r.id}><Line reservation={r} draw={drawOf(r, openDraws)} /></ListItem>)}</List>}
    </Card>
  )
}
