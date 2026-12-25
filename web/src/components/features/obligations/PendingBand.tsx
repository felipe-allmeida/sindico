import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import type { Theme } from '@mui/material/styles'
import { Link as RouterLink } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Button } from '../../design-system/button/Button'
import { Icon } from '../../design-system/icon/Icon'

/** The address of the screen that dates the deadlines still without a date. */
export const datesPath = '/commitments/deadlines/dates'

type PendingBandProps = {
  /** How many deadlines have no date yet; the band shows only while there is one. */
  count: number
  /** Whether the person is of the team and can date them. */
  writes: boolean
}

/**
 * The band over the deadlines while some have no date: how many, and the way to the screen that dates them. They stay
 * out of the list, since filling in data is not an item of a list.
 * @remarks On a phone the whole band is one yellow button, with an icon and an arrow.
 */
export function PendingBand({ count, writes }: PendingBandProps): ReactElement | null {
  const { t } = useTranslation()
  const wide = useMediaQuery((theme: Theme) => theme.breakpoints.up('md'), { noSsr: true })
  if (count === 0) return null
  const what = t('{{count}} deadlines still without a date', { count })
  if (!writes) {
    return (
      <Typography variant="body2" sx={{ borderRadius: 2, border: 1, borderColor: 'divider', bgcolor: 'background.paper', px: 2, py: 1.5, color: 'text.secondary' }}>
        {what}. {t('The team still has to say when each one is due.')}
      </Typography>
    )
  }
  if (wide) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, borderRadius: 2, border: 1, borderColor: 'divider', bgcolor: 'background.paper', px: 2, py: 1.5 }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontWeight: 600 }}>{what}</Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('Without it, the system does not warn of the due date.')}</Typography>
        </Box>
        <Button variant="outlined" to={datesPath}>{t('Tell the dates')}</Button>
      </Box>
    )
  }
  return (
    <Box component={RouterLink} to={datesPath} sx={{
      display: 'flex', alignItems: 'center', gap: 1.5, minHeight: 56, my: 0.5, borderRadius: 2, border: 1, borderColor: 'warning.main',
      bgcolor: 'warning.soft', color: 'warning.dark', px: 1.5, py: 1, textDecoration: 'none',
    }}>
      <Box component="span" sx={{ display: 'flex', flex: 'none' }}><Icon name="Calendar" size={24} /></Box>
      <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
        <Typography component="span" sx={{ display: 'block', fontWeight: 600 }}>{t('Tell the dates of {{count}} deadlines', { count })}</Typography>
        <Typography component="span" variant="body2" sx={{ display: 'block' }}>{t('Without a date, you get no warning.')}</Typography>
      </Box>
      <Box component="span" sx={{ display: 'flex', flex: 'none' }}><Icon name="Chevron" size={20} /></Box>
    </Box>
  )
}
