import Box from '@mui/material/Box'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { Visits } from '../../../api/types'

/** How the visit commitment of the contract stands, in words. */
export type VisitsLineProps = { visits: Pick<Visits, 'kept' | 'missed' | 'keptPercent' | 'required' | 'period' | 'monthVisits'> }

// The line takes the size of the text around it: a card at the size of the text, a commitment smaller.
const line = { m: 0 }
const strong = { fontWeight: 600 }
const failed = { fontWeight: 600, color: 'error.main' }

export function VisitsLine({ visits }: VisitsLineProps): ReactElement {
  const { t } = useTranslation()
  const { kept, missed, keptPercent: percent, required, period, monthVisits } = visits
  if (period === 'Month') {
    if (percent === null) return <Box component="p" sx={{ ...line, color: 'text.secondary' }}>{t('The visits have not started counting yet.')}</Box>
    return (
      <Box component="p" sx={line}>
        <Box component="b" sx={strong}>{t('{{made}} of {{count}} visits made in the month.', { made: monthVisits, count: required })}</Box>{' '}
        {missed > 0 && <Box component="b" sx={failed}>{t('The month ended without the promised visits.')}</Box>}
      </Box>
    )
  }
  if (percent === null) return <Box component="p" sx={{ ...line, color: 'text.secondary' }}>{t('No week has been judged yet.')}</Box>
  return (
    <Box component="p" sx={line}>
      <Box component="b" sx={strong}>{required === 1
        ? t('{{kept}} of {{count}} weeks with a visit ({{percent}}%).', { kept, count: kept + missed, percent })
        : t('{{kept}} of {{count}} weeks with the promised visits ({{percent}}%).', { kept, count: kept + missed, percent })}</Box>{' '}
      {missed > 0 && <Box component="b" sx={failed}>{required === 1
        ? t('{{count}} weeks without a visit.', { count: missed })
        : t('{{count}} weeks without the promised visits.', { count: missed })}</Box>}
    </Box>
  )
}
