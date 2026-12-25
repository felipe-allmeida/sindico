import type { ReactElement, ReactNode } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { Link as RouterLink } from 'react-router'
import { useTranslation } from 'react-i18next'
import type { CommonArea, Reservation } from '../../../api/types'
import { Icon, type IconName } from '../../design-system/icon/Icon'
import { areaStatus, bookingSummary, hoursSummary } from '../../../lib/areas'
import { StatusTag } from '../../design-system/status-tag/StatusTag'
import { shortDate } from '../../../lib/dates'
import { muted } from './look'
import { AreaCover } from './AreaCover'
import { BookingLine } from './BookingLine'

type AreaCardProps = {
  area: CommonArea
  /** Whether who looks changes the areas: then the whole card opens the page of the area. */
  writes: boolean
  /** The nearest booking of the area that still stands, when who looks sees the bookings of everyone. */
  next?: Reservation
}

/** One thing known about the area, after the icon that says what it is. */
function Fact({ icon, children }: { icon: IconName; children: ReactNode }): ReactElement {
  return (
    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
      <Box component="span" sx={{ display: 'flex', flex: 'none', pt: 0.25, color: 'text.secondary' }}><Icon name={icon} size={18} /></Box>
      <Typography component="span" variant="body2" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>{children}</Typography>
    </Box>
  )
}

/** The frame of a card: a surface with a line around it, as tall as the others of its row. */
const frame = {
  display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden', borderRadius: 2, border: 1, borderColor: 'divider',
  bgcolor: 'background.paper', color: 'text.primary', textDecoration: 'none',
} as const

/**
 * One area as a card: its cover on top, and under it the hours, how many people fit and how it is booked.
 * @remarks For the team the whole card is the link to the page of the area, so the cover stands still. A resident, who has
 * no page to open, gets the photos taking turns, the rules and the way to book right on the card.
 */
export function AreaCard({ area, writes, next }: AreaCardProps): ReactElement {
  const { t } = useTranslation()
  const status = areaStatus(area)
  const facts = (
    <Stack sx={{ flex: 1, gap: 1, p: 2 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
        <Typography variant="title" component="h2" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>{area.name}</Typography>
        {status && <StatusTag tone={status.tone}>{status.text}</StatusTag>}
      </Box>
      <Fact icon="Clock">{hoursSummary(area) || t('Hours not informed')}</Fact>
      <Fact icon="People">{area.capacity === null ? t('Capacity not informed') : t('{{count}} people', { count: area.capacity })}</Fact>
      <Fact icon="Calendar">
        {writes ? bookingSummary(area) : <BookingLine area={area} />}
        {next && `. ${t('Next on {{date}}', { date: shortDate(next.date) })}`}
      </Fact>
      {!writes && area.rules && <Typography variant="body2" sx={{ ...muted, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{area.rules}</Typography>}
    </Stack>
  )

  if (!writes) return <Box component="article" sx={frame}><AreaCover area={area} />{facts}</Box>
  return (
    <Box component={RouterLink} to={`/areas/${area.id}`} aria-label={area.name} sx={{ ...frame, '&:hover': { borderColor: 'primary.main' } }}>
      <AreaCover area={area} still />
      {facts}
    </Box>
  )
}
