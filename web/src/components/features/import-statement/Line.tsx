import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import { useTranslation } from 'react-i18next'
import type { ImportLine } from '../../../api/types'
import { ListItem } from '../../design-system/list-item/ListItem'
import { StatusTag } from '../../design-system/status-tag/StatusTag'
import { Tag } from '../../design-system/tag/Tag'
import { monthName } from '../../../lib/dates'
import { entryCategoryLabel } from '../../../lib/labels'
import { EntryLine } from '../finance/EntryLine'

type LineProps = {
  line: ImportLine
}

export function Line({ line }: LineProps): ReactElement {
  const { t } = useTranslation()
  return (
    <ListItem><Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
      <EntryLine entry={{ ...line, account: '' }} />
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, pl: 8, typography: 'caption', color: 'text.secondary' }}>
        <Tag>{entryCategoryLabel(line.category)}</Tag>
        {line.competenceMonth && <Tag>{t('Of {{month}}', { month: monthName(line.competenceMonth) })}</Tag>}
        {line.status === 'Repeated' && <StatusTag tone="off">{t('Already imported')}</StatusTag>}
        {line.status === 'Invalid' && <StatusTag tone="bad">{line.error ?? t('Left out')}</StatusTag>}
      </Box>
    </Box></ListItem>
  )
}
