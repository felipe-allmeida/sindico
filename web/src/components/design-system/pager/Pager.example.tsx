import { useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import Box from '@mui/material/Box'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { PeriodFilter, usePeriod } from '../period-filter/PeriodFilter'
import { Select } from '../select/Select'
import { Pager, usePage } from './Pager'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'data', order: 20 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  const [role, setRole] = useState('')
  const [peoplePage, setPeoplePage] = usePage(role)
  const chosenPeriod = usePeriod(['month', 'thirty', 'previous', 'year'] as const, 'month')
  return (
    <Piece names="Pager, usePage, PeriodFilter, usePeriod" use={t('Pager ends a long list, twenty lines at a time: which lines are shown, the numbers of the pages and the arrows, or "1 of 28" between the arrows on a phone. usePage goes back to the first page when the filter or the search changes. PeriodFilter picks the period a screen adds up, ready or set by hand, and usePeriod keeps it in the address. A Select with hideLabel is a filter over a list.')}>
      <PeriodFilter {...chosenPeriod} options={[
        { value: 'month', label: t('This month'), detail: t('1 to 23 December') }, { value: 'thirty', label: t('30 days'), detail: t('24 November to 23 December') },
        { value: 'previous', label: t('Last month'), detail: t('1 to 30 November') }, { value: 'year', label: t('This year'), detail: t('January to December') },
      ]} />
      <Box sx={{ maxWidth: 220 }}>
        <Select id="design-role" label={t('Role')} hideLabel value={role} onChange={setRole}
          options={[{ value: '', label: t('All roles') }, { value: 'resident', label: t('Resident') }, { value: 'counselor', label: t('Board member') }]} />
      </Box>
      <Pager label={t('Pages of the people')} page={peoplePage} total={role === '' ? 554 : 61} onChange={setPeoplePage} />
    </Piece>
  )
}
