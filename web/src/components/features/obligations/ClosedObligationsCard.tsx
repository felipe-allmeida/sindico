import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { Obligation } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { List } from '../../design-system/list/List'
import { ListRow } from '../../design-system/list-row/ListRow'
import { fullDate } from '../../../lib/dates'
import { deadlinePath } from './SlotDetail'

type ClosedObligationsCardProps = {
  closed: Obligation[]
}

/** The deadlines that no longer count, each with why: done once, or closed with a reason. Each opens its own screen. */
export function ClosedObligationsCard({ closed }: ClosedObligationsCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Card title={t('Closed deadlines')}>
      <List dividers aria-label={t('Closed deadlines')}>
        {closed.map((o) => (
          <ListRow key={o.id} to={deadlinePath(o.id)} title={o.title} wrap
            detail={o.cancelReason ? t('Cancelled: {{reason}}', { reason: o.cancelReason }) : o.lastDoneOn ? t('Done on {{date}}', { date: fullDate(o.lastDoneOn) }) : t('Done')} />
        ))}
      </List>
    </Card>
  )
}
