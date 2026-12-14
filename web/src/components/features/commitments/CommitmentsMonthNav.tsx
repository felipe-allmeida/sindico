import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import MuiLink from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Button } from '../../design-system/button/Button'
import { currentMonth, monthName, shiftMonth } from '../../../lib/dates'
import { linkSx } from './commitmentStyles'

type CommitmentsMonthNavProps = {
  month: string
  setMonth: (month: string) => void
}

export function CommitmentsMonthNav({ month, setMonth }: CommitmentsMonthNavProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Box component="nav" aria-label={t('Month')}
      sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { xs: 'flex-start', sm: 'center' }, justifyContent: { sm: 'space-between' }, gap: 1.5 }}>
      <Box sx={{ display: 'flex', maxWidth: '100%', alignItems: 'center', gap: 1.5 }}>
        <Button variant="outlined" color="inherit" aria-label={t('Previous month')} onClick={() => setMonth(shiftMonth(month, -1))}>‹</Button>
        <Typography component="b" variant="title" sx={{ width: 176, minWidth: 0, textAlign: 'center', '&::first-letter': { textTransform: 'uppercase' } }}>{monthName(month)}</Typography>
        <Button variant="outlined" color="inherit" aria-label={t('Next month')} disabled={month >= currentMonth()} onClick={() => setMonth(shiftMonth(month, 1))}>›</Button>
      </Box>
      <MuiLink component={Link} to="/report" variant="body2" sx={linkSx}>{t('Open the report of the month')} ›</MuiLink>
    </Box>
  )
}
