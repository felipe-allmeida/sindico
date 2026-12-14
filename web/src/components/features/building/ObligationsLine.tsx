import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'

/** How the open obligations stand, in words: all up to date, or how many are overdue and due soon. */
export type ObligationsLineProps = { open: number; overdue: number; dueSoon: number }

export function ObligationsLine({ open, overdue, dueSoon }: ObligationsLineProps): ReactElement {
  const { t } = useTranslation()
  if (open === 0) return <Typography sx={{ color: 'text.secondary' }}>{t('No obligations registered yet.')}</Typography>
  return (
    <Typography>
      {overdue === 0
        ? <Box component="b" sx={{ fontWeight: 600 }}>{t('Nothing overdue among {{count}} obligations.', { count: open })}</Box>
        : <Box component="b" sx={{ fontWeight: 600, color: 'error.main' }}>{t('{{count}} obligations overdue.', { count: overdue })}</Box>}{' '}
      {dueSoon > 0 && <Box component="span" sx={{ color: 'text.secondary' }}>{t('{{count}} due in the next 30 days.', { count: dueSoon })}</Box>}
    </Typography>
  )
}
