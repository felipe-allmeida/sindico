import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import type { CatalogItem } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { Checkbox } from '../../design-system/checkbox/Checkbox'
import { List } from '../../design-system/list/List'
import { ListItem } from '../../design-system/list-item/ListItem'
import { StatusTag } from '../../design-system/status-tag/StatusTag'
import { Tag } from '../../design-system/tag/Tag'
import { recurrenceLabel, sourceLabel } from '../../../lib/labels'

type CatalogPickerProps = {
  title: string
  items: CatalogItem[]
  isChecked: (item: CatalogItem) => boolean
  onToggle: (item: CatalogItem, checked: boolean) => void
}

/** One group of the catalog: each item with how often it repeats, its basis and where the demand comes from. */
export function CatalogPicker({ title, items, isChecked, onToggle }: CatalogPickerProps): ReactElement {
  const { t } = useTranslation()
  return (
    <Card title={title}>
      <List dividers aria-label={title}>
        {items.map((item) => (
          <ListItem key={item.key}><Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, minWidth: 0 }}>
            {item.inAgenda
              ? (
                <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 2, rowGap: 0.5 }}>
                  <Box component="b" sx={{ fontWeight: 600 }}>{item.title}</Box>
                  <StatusTag tone="good">{t('Already in the agenda')}</StatusTag>
                </Box>)
              : <Checkbox label={item.title} checked={isChecked(item)} onChange={(_, checked) => onToggle(item, checked)} />}
            <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, typography: 'caption', color: 'text.secondary' }}>
              <Tag>{sourceLabel(item.source)}</Tag>
              <span>{recurrenceLabel(item.recurrenceMonths)}</span>
              <span>{item.basis}</span>
            </Box>
            {item.cancelReason && !item.inAgenda && (
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('Cancelled: {{reason}}', { reason: item.cancelReason })}</Typography>
            )}
          </Box></ListItem>
        ))}
      </List>
    </Card>
  )
}
