import type { TicketSummary } from '../../../api/types'
import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { Card } from '../../design-system/card/Card'
import { Ring } from '../../design-system/ring/Ring'
import { monthYear } from '../../../lib/dates'
import { ringRow, ringText } from './home'

type RequestResponseCardProps = {
  summary: TicketSummary
}

export function RequestResponseCard({ summary }: RequestResponseCardProps): ReactElement {
  const { t } = useTranslation()
  const { onTime, late, overdue, running, onTimePercent, targetHours } = summary
  const judged = onTime + late + overdue

  return (
    <Card title={t('Answers to requests in {{month}}', { month: monthYear(new Date().toISOString()) })}
      action={{ label: t('See requests'), to: '/tickets' }}>
      <Box sx={ringRow}>
      <Ring percent={onTimePercent} />
      <Box sx={ringText}>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {judged === 0
          ? t('No request has reached the deadline this month yet.')
          : t('{{onTime}} of {{count}} requests answered within {{hours}} business hours.', { onTime, count: judged, hours: targetHours })}
      </Typography>
      {(overdue > 0 || running > 0) && (
        <Typography variant="body2" sx={{ mt: 0.5 }}>
          {overdue > 0 && <Box component="b" sx={{ fontWeight: 600, color: 'error.main' }}>{t('{{count}} late without an answer.', { count: overdue })} </Box>}
          {running > 0 && <Box component="span" sx={{ color: 'text.secondary' }}>{t('{{count}} waiting, still on time.', { count: running })}</Box>}
        </Typography>
      )}
      <Typography component="p" variant="caption" sx={{ mt: 1, color: 'text.secondary' }}>{t('Everyone in the building sees this number.')}</Typography>
      </Box>
      </Box>
    </Card>
  )
}
