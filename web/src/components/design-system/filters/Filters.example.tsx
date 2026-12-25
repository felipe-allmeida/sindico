import { useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { BottomSheet } from '../bottom-sheet/BottomSheet'
import { Button } from '../button/Button'
import { SearchField } from '../search-field/SearchField'
import { Select } from '../select/Select'
import { Filters } from './Filters'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'data', order: 110 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  const [search, setSearch] = useState('')
  const [sheet, setSheet] = useState(false)
  const [who, setWho] = useState('')
  return (
    <Piece names="Filters, BottomSheet" use={t('Filters keeps the filters of a list beside its search: in a row on a wide screen, behind a button with the number of filters on and in a sheet from below on a phone. BottomSheet is that sheet, for anything a phone opens over the screen; it closes on a tap outside it or on Escape.')}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'end', gap: 1.5 }}>
        <SearchField label={t('Search')} value={search} onChange={setSearch} />
        <Filters label={t('Filters')} active={who ? 1 : 0} result={t('See {{count}} records', { count: who ? 12 : 56 })}>
          <Select label={t('Who')} value={who} onChange={setWho} fullWidth={false}
            options={[{ value: '', label: t('Everyone') }, { value: 'team', label: t('The team') }]} />
        </Filters>
      </Box>
      <Box><Button variant="outlined" color="inherit" onClick={() => setSheet(true)}>{t('Open the sheet')}</Button></Box>
      <BottomSheet open={sheet} onClose={() => setSheet(false)} label={t('Period')} title={t('Period')}
        action={<Button variant="contained" onClick={() => setSheet(false)}>{t('Close')}</Button>}>
        <Typography variant="body2" sx={{ px: 0.5 }}>{t('The content scrolls, and what is at the foot stays in sight.')}</Typography>
      </BottomSheet>
    </Piece>
  )
}
