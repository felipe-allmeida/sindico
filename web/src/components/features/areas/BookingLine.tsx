import type { ReactElement } from 'react'
import Link from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { Link as RouterLink } from 'react-router'
import { useTranslation } from 'react-i18next'
import type { CommonArea } from '../../../api/types'
import { smallLink } from './look'

type BookingLineProps = {
  area: CommonArea
}

/** How the area is booked, in a line or two: with the team and for which period, or where else, with the link. */
export function BookingLine({ area }: BookingLineProps): ReactElement {
  const { t } = useTranslation()
  const booking = area.booking
  if (!area.needsBooking) return <>{t('No booking needed')}</>
  if (booking?.mode === 'Elsewhere') {
    return (
      <>
        {booking.link
          ? <Link href={booking.link} target="_blank" rel="noopener noreferrer" sx={{ fontWeight: 600, textUnderlineOffset: 4 }}>{t('Book on another site')}</Link>
          : t('Booked outside this system')}
        {booking.notes && <Typography component="span" variant="body2" sx={bookingNotes}>{booking.notes}</Typography>}
      </>
    )
  }
  return (
    <>
      {booking?.period === 'Shift'
        ? t('By shift: {{shifts}}', { shifts: booking.shifts.map((s) => `${s.name} (${s.start}–${s.end})`).join(', ') })
        : t('For the whole day')}
      <Link component={RouterLink} to={`/reservations?area=${area.id}`} sx={{ ...smallLink, display: 'block', fontWeight: 600 }}>{t('Book')}</Link>
      {booking?.notes && <Typography component="span" variant="body2" sx={bookingNotes}>{booking.notes}</Typography>}
    </>
  )
}

/** What the team wrote about booking, under the way to book. */
const bookingNotes = { display: 'block', whiteSpace: 'pre-line', color: 'text.secondary' } as const
