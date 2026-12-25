import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Card } from '../../design-system/card/Card'
import { EmptyState } from '../../design-system/empty-state/EmptyState'
import { List } from '../../design-system/list/List'
import { ListRow } from '../../design-system/list-row/ListRow'
import { rowDate, type UpcomingItem } from './upcoming'

type UpcomingCardProps = { items: UpcomingItem[] }

/** What has a date in the next days, the nearest first, each line opening the screen that holds it. */
export function UpcomingCard({ items }: UpcomingCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Card title={t('Next days')}>
      {items.length === 0 && <EmptyState>{t('Nothing has a date in the next days.')}</EmptyState>}
      {items.length > 0 && (
        <List dividers aria-label={t('Next days')}>
          {items.map((item) => <ListRow key={item.key} to={item.to} start={rowDate(item.day)} title={item.title} detail={item.detail} wrap />)}
        </List>
      )}
    </Card>
  )
}
