import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { TicketStatus } from '../../../api/types'
import { ticketStatusLabel, ticketStatuses } from '../../../lib/labels'

/** A status to filter by, as a pill with how many requests it holds; the one picked is filled with the colour of the site. */
const filterSx = {
  display: 'inline-flex', alignItems: 'center', gap: 0.75, borderRadius: 999, border: 1, borderColor: 'divider', px: 1.5, py: 0.5, minHeight: 36,
  typography: 'body2', fontWeight: 600, color: 'text.secondary', whiteSpace: 'nowrap',
  '&:hover': { borderColor: 'primary.main' },
  '&[aria-pressed="true"]': { borderColor: 'primary.main', bgcolor: 'primary.soft', color: 'primary.main' },
} as const

export type TicketFiltersProps = {
  status: TicketStatus | ''
  setStatus: (status: TicketStatus | '') => void
  /** How many requests each status holds, and all of them under the empty status. */
  counts: Record<TicketStatus | '', number>
}

/** The statuses to filter the requests by, each with how many requests are in it. */
export function TicketFilters({ status, setStatus, counts }: TicketFiltersProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Box role="group" aria-label={t('Filter by status')} sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
      {(['', ...ticketStatuses] as const).map((s) => (
        <ButtonBase key={s || 'all'} type="button" aria-pressed={status === s} onClick={() => setStatus(s)} sx={filterSx}>
          {s ? ticketStatusLabel(s) : t('All')}{' '}
          <Box component="span" sx={{ fontVariantNumeric: 'tabular-nums', fontWeight: 400 }}>{counts[s]}</Box>
        </ButtonBase>
      ))}
    </Box>
  )
}
