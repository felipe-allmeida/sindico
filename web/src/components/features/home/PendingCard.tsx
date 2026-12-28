import { useState, type ReactElement } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import type { Theme } from '@mui/material/styles'
import { useTranslation } from 'react-i18next'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { EmptyState } from '../../design-system/empty-state/EmptyState'
import { List } from '../../design-system/list/List'
import { ListRow } from '../../design-system/list-row/ListRow'
import { Skeleton } from '../../design-system/skeleton/Skeleton'
import type { PendingItem } from './pending'

/** The items shown on a phone before the list is opened in full. */
export const firstShown = 5

/** The name of the place of the list in the page, for the line at the top that leads to it. */
export const pendingAnchor = 'to-resolve'

type PendingCardProps = {
  items: PendingItem[]
  /** Whether the lists the items come from are still on their way. */
  pending: boolean
}

/**
 * What asks the team for action now, the urgent and the late first. The whole line opens the screen where it is
 * handled. On a wide screen the list keeps the height of eight lines and scrolls inside, by the keyboard too, so the
 * page does not grow with it; on a phone it shows the first five and a button for the rest.
 */
export function PendingCard({ items, pending }: PendingCardProps): ReactElement {
  const { t } = useTranslation()
  const wide = useMediaQuery((theme: Theme) => theme.breakpoints.up('md'), { noSsr: true })
  const [all, setAll] = useState(false)
  const shown = wide || all ? items : items.slice(0, firstShown)

  return (
    <Box id={pendingAnchor} sx={{ display: 'grid', scrollMarginTop: 80 }}>
      <Card title={t('To resolve')}
        action={items.length > 0 ? <Typography variant="caption" sx={{ color: 'text.secondary' }}>{t('{{count}} items', { count: items.length })}</Typography> : undefined}>
        {pending && items.length === 0 && <Skeleton rows={3} />}
        {!pending && items.length === 0 && <EmptyState>{t('Nothing is waiting for the team now.')}</EmptyState>}
        {items.length > 0 && (
          <Box {...(wide && { tabIndex: 0, role: 'group', 'aria-label': t('To resolve') })} sx={{ maxHeight: { md: 440 }, overflowY: { md: 'auto' }, px: { md: 1 }, mx: { md: -1 } }}>
            <List dividers aria-label={t('To resolve')}>
              {shown.map((item) => (
                <ListRow key={item.key} to={item.to} start={item.icon} title={item.title} inline {...(item.tone === 'bad' ? { alert: item.detail } : { detail: item.detail })} />
              ))}
            </List>
          </Box>
        )}
        {!wide && items.length > firstShown && (
          <Box sx={{ mt: 1.5 }}>
            <Button variant="text" onClick={() => setAll(!all)}>
              {all ? t('Show fewer') : t('See all {{count}}', { count: items.length })}
            </Button>
          </Box>
        )}
      </Card>
    </Box>
  )
}
