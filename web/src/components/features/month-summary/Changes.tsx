import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import type { MonthSummary } from '../../../api/types'
import { EmptyState } from '../../design-system/empty-state/EmptyState'
import { List } from '../../design-system/list/List'
import { ListItem } from '../../design-system/list-item/ListItem'
import { entryCategoryLabel } from '../../../lib/labels'
import { formatCents } from '../../../lib/money'

type ChangesProps = {
  summary: MonthSummary
}

export function Changes({ summary }: ChangesProps): ReactElement {
  const { t } = useTranslation()
  if (!summary.previous) return <EmptyState>{t('There are no entries of the month before to compare with.')}</EmptyState>
  if (summary.changes.length === 0) return <EmptyState>{t('The expenses stayed the same in every category.')}</EmptyState>
  return (
    <List dividers>
      {summary.changes.map((change) => {
        const up = change.cents > change.previousCents
        return (
          <ListItem key={change.category}><Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 2, rowGap: 0.5 }}>
            <Box component="b" sx={{ fontWeight: 600 }}>{entryCategoryLabel(change.category)}</Box>
            <Typography component="span" variant="body2">
              {up
                ? t('Up {{amount}}: from {{before}} to {{now}}', { amount: formatCents(change.cents - change.previousCents), before: formatCents(change.previousCents), now: formatCents(change.cents) })
                : t('Down {{amount}}: from {{before}} to {{now}}', { amount: formatCents(change.previousCents - change.cents), before: formatCents(change.previousCents), now: formatCents(change.cents) })}
            </Typography>
          </Box></ListItem>
        )
      })}
    </List>
  )
}
