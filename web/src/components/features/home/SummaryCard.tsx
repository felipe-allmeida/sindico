import type { ReactElement } from 'react'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { Card } from '../../design-system/card/Card'
import { List } from '../../design-system/list/List'
import { ListRow } from '../../design-system/list-row/ListRow'
import type { SummaryLine } from './summary'

type SummaryCardProps = {
  lines: SummaryLine[]
}

/**
 * The building in a few lines. The API writes no summary of its own, so the lines are put together from its numbers
 * and the card says so, without passing them off as written by the assistant.
 */
export function SummaryCard({ lines }: SummaryCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Card title={t('Summary of the building')}>
      <List dividers aria-label={t('Summary of the building')}>
        {lines.map((line) => (
          <ListRow key={line.key} to={line.to} title={line.title} {...(line.tone === 'bad' ? { alert: line.detail } : { detail: line.detail })} wrap />
        ))}
      </List>
      <Typography variant="caption" component="p" sx={{ mt: 1.5, color: 'text.secondary' }}>{t('Put together from the numbers of the system, not written by the assistant.')}</Typography>
    </Card>
  )
}
