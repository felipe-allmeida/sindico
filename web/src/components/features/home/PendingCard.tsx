import { useState, type ReactElement } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { EmptyState } from '../../design-system/empty-state/EmptyState'
import { List } from '../../design-system/list/List'
import { ListRow } from '../../design-system/list-row/ListRow'
import { Skeleton } from '../../design-system/skeleton/Skeleton'
import type { PendingItem } from './pending'

/** The items shown before the list is opened in full. */
const firstShown = 5

type PendingCardProps = {
  items: PendingItem[]
  /** Whether the lists the items come from are still on their way. */
  pending: boolean
}

/** What asks the team for action now, the late first, each line leading to where it is handled. */
export function PendingCard({ items, pending }: PendingCardProps): ReactElement {
  const { t } = useTranslation()
  const [all, setAll] = useState(false)
  const shown = all ? items : items.slice(0, firstShown)

  return (
    <Card title={t('To resolve')}
      action={items.length > 0 ? <Typography variant="caption" sx={{ color: 'text.secondary' }}>{t('{{count}} items', { count: items.length })}</Typography> : undefined}>
      {pending && items.length === 0 && <Skeleton rows={3} />}
      {!pending && items.length === 0 && <EmptyState>{t('Nothing is waiting for the team now.')}</EmptyState>}
      {items.length > 0 && (
        <List dividers aria-label={t('To resolve')}>
          {shown.map((item) => (
            <ListRow key={item.key} to={item.to} title={item.title} {...(item.tone === 'bad' ? { alert: item.detail } : { detail: item.detail })} />
          ))}
        </List>
      )}
      {items.length > firstShown && (
        <Box sx={{ mt: 1.5 }}>
          <Button variant="text" onClick={() => setAll(!all)}>
            {all ? t('Show fewer') : t('Show all {{count}}', { count: items.length })}
          </Button>
        </Box>
      )}
    </Card>
  )
}
