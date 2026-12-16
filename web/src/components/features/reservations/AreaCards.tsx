import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import type { CommonArea } from '../../../api/types'

type AreaCardsProps = {
  areas: CommonArea[]
  /** The area the screen shows, or an empty text for all of them. */
  selected: string
  onSelect: (areaId: string) => void
  /** How many bookings each area holds in the month on the calendar. */
  counts: Map<string, number>
}

/** What an area holds and how it is booked, such as "até 40 pessoas · 2 turnos". */
export function areaDetails(area: CommonArea, t: TFunction): string {
  const booking = area.booking
  return [
    area.capacity ? t('up to {{count}} people', { count: area.capacity }) : null,
    booking?.period === 'Shift' ? t('{{count}} shifts', { count: booking.shifts.length }) : t('whole day'),
    booking?.needsApproval === false ? t('confirmed at once') : null,
  ].filter(Boolean).join(' · ')
}

/**
 * The areas booked with the team as a row of buttons, "All" first, each with the bookings of the month. Choosing one
 * shows only its bookings. On a wide screen the row wraps; on a phone it scrolls sideways, so eight areas take one line.
 */
export function AreaCards({ areas, selected, onSelect, counts }: AreaCardsProps): ReactElement {
  const { t } = useTranslation()
  const total = [...counts.values()].reduce((sum, count) => sum + count, 0)
  const options = [{ id: '', name: t('All areas'), count: total }, ...areas.map((area) => ({ id: area.id, name: area.name, count: counts.get(area.id) ?? 0 }))]

  return (
    <Box role="group" aria-label={t('Areas')} sx={{
      display: 'flex', gap: 0.75, flexWrap: { xs: 'nowrap', md: 'wrap' }, overflowX: { xs: 'auto', md: 'visible' },
      mx: { xs: -1.75, md: 0 }, px: { xs: 1.75, md: 0 }, pb: { xs: 0.5, md: 0 }, scrollbarWidth: 'none',
    }}>
      {options.map((option) => {
        const chosen = option.id === selected
        return (
          <ButtonBase key={option.id || 'all'} aria-pressed={chosen} onClick={() => onSelect(option.id)}
            sx={{
              flex: 'none', display: 'inline-flex', alignItems: 'center', gap: 0.75, minHeight: 36, px: 1.5, borderRadius: 999, border: 1,
              typography: 'body2', fontWeight: 500, whiteSpace: 'nowrap',
              borderColor: chosen ? 'primary.main' : 'divider', bgcolor: chosen ? 'primary.soft' : 'background.paper',
              '&:hover': { borderColor: chosen ? 'primary.main' : 'text.secondary' },
            }}>
            {option.name}
            <Box component="span" sx={{ typography: 'caption', color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}>{option.count}</Box>
          </ButtonBase>
        )
      })}
    </Box>
  )
}
