import type { ImportRecord } from '../../../api/types'
import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { errorMessage } from '../../../api/client'
import { Card } from '../../design-system/card/Card'
import { EmptyState } from '../../design-system/empty-state/EmptyState'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { List } from '../../design-system/list/List'
import { ListItem } from '../../design-system/list-item/ListItem'
import { Tag } from '../../design-system/tag/Tag'
import { fullDate } from '../../../lib/dates'
import { accountLabel } from '../../../lib/labels'

type ImportedStatementsCardProps = {
  imports: ImportRecord[] | undefined
  failed: boolean
  error: Error | null
  accounts: string[]
}

export function ImportedStatementsCard({ imports, failed, error, accounts }: ImportedStatementsCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Card title={t('Statements already imported')}>
      {failed && <ErrorNote>{errorMessage(error)}</ErrorNote>}
      {imports?.length === 0 && <EmptyState>{t('None yet. The first statement imported shows here, with the days it covers.')}</EmptyState>}
      {imports && imports.length > 0 && (
        <List dividers>
          {imports.map((record) => (
            <ListItem key={record.id}><Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 2, rowGap: 0.5 }}>
              <Box component="span" sx={{ minWidth: 0 }}>
                <Box component="b" sx={{ display: 'block', overflowWrap: 'anywhere', fontWeight: 600 }}>{record.fileName || t('Statement')}</Box>
                <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, typography: 'caption', color: 'text.secondary' }}>
                  {accounts.length > 0 && <Tag>{accountLabel(record.account)}</Tag>}
                  <span>{t('{{from}} to {{to}}', { from: fullDate(record.firstDate), to: fullDate(record.lastDate) })}</span>
                </Box>
              </Box>
              <Typography component="span" variant="body2" sx={{ color: 'text.secondary' }}>{record.entries === 0 ? t('Balance of the fund') : t('{{count}} entries', { count: record.entries })}</Typography>
            </Box></ListItem>
          ))}
        </List>
      )}
    </Card>
  )
}
