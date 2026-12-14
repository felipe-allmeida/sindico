import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { CommonArea } from '../../../api/types'
import { muted } from './reservations'

type AreaCardsProps = {
  areas: CommonArea[]
  /** The area the screen shows, or an empty text for all of them. */
  selected: string
  onSelect: (areaId: string) => void
  /** How many bookings each area holds from today on, for the team; a resident sees only the details. */
  counts: Map<string, number> | null
}

/**
 * The areas booked with the team, each as a small card with what it holds and how it is booked. Choosing one shows only
 * its bookings; choosing it again shows all. Two columns on a phone and four on a wide screen, so eight areas still fit.
 */
export function AreaCards({ areas, selected, onSelect, counts }: AreaCardsProps): ReactElement {
  const { t } = useTranslation()

  function details(area: CommonArea) {
    const booking = area.booking
    return [
      area.capacity ? t('up to {{count}} people', { count: area.capacity }) : null,
      booking?.period === 'Shift' ? t('{{count}} shifts', { count: booking.shifts.length }) : t('whole day'),
      booking?.needsApproval === false ? t('confirmed at once') : null,
    ].filter(Boolean).join(' · ')
  }

  return (
    <Box role="group" aria-label={t('Areas')} sx={{
      display: 'grid', gap: 1,
      gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(3, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' },
    }}>
      {areas.map((area) => {
        const chosen = area.id === selected
        const count = counts?.get(area.id) ?? 0
        return (
          <ButtonBase key={area.id} aria-pressed={chosen} onClick={() => onSelect(chosen ? '' : area.id)}
            sx={{
              display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { xs: 'stretch', sm: 'center' }, justifyContent: 'space-between', gap: 1, minWidth: 0, textAlign: 'left',
              borderRadius: 1.5, border: 1, px: 1.5, py: 1, minHeight: 56,
              borderColor: chosen ? 'primary.main' : 'divider', bgcolor: chosen ? 'primary.soft' : 'background.paper',
              '&:hover': { borderColor: chosen ? 'primary.main' : 'text.secondary' },
            }}>
            <Box component="span" sx={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
              <Typography component="span" variant="body2" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{area.name}</Typography>
              <Typography component="span" variant="caption" sx={{ ...muted, lineHeight: 1.3 }}>{details(area)}</Typography>
            </Box>
            {counts && (
              <Box component="span" sx={{ display: 'flex', flexDirection: { xs: 'row', sm: 'column' }, alignItems: { xs: 'baseline', sm: 'flex-end' }, gap: { xs: 0.5, sm: 0 }, flex: 'none' }}>
                <Typography component="span" variant="title" sx={{ fontWeight: 600, lineHeight: 1 }}>{count}</Typography>
                <Typography component="span" variant="caption" sx={muted}>{t('ahead')}</Typography>
              </Box>
            )}
          </ButtonBase>
        )
      })}
    </Box>
  )
}
