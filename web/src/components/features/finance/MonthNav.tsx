import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { currentMonth, monthName, shiftMonth } from '../../../lib/dates'
import { Button } from '../../design-system/button/Button'

export type MonthNavProps = {
  /** The month shown, as yyyy-mm. */
  month: string
  onChange: (month: string) => void
}

/** The month being looked at, with the way to the month before and to the next, never past the current one. */
export function MonthNav({ month, onChange }: MonthNavProps): ReactElement {
  const { t } = useTranslation()
  return (
    <Box component="nav" aria-label={t('Month')} sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
      <Button variant="outlined" color="inherit" aria-label={t('Previous month')} onClick={() => onChange(shiftMonth(month, -1))}>‹</Button>
      <Typography component="b" variant="title"
        sx={{ minWidth: { xs: 0, sm: 176 }, flex: { xs: 1, sm: 'none' }, textAlign: 'center', '&::first-letter': { textTransform: 'uppercase' } }}>
        {monthName(month)}
      </Typography>
      <Button variant="outlined" color="inherit" aria-label={t('Next month')} disabled={month >= currentMonth()} onClick={() => onChange(shiftMonth(month, 1))}>›</Button>
    </Box>
  )
}
