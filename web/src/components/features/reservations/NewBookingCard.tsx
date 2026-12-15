import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import type { CommonArea } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { AskForm } from './AskForm'
import { muted, smallHeading } from './reservations'

type NewBookingCardProps = {
  bookable: CommonArea[]
  elsewhere: CommonArea[]
  initialAreaId?: string
}

export function NewBookingCard({ bookable, elsewhere, initialAreaId }: NewBookingCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Card>
      {bookable.length > 0 ? <AskForm areas={bookable} initialAreaId={initialAreaId} /> : <Typography sx={muted}>{t('No area is booked here yet.')}</Typography>}
      {elsewhere.length > 0 && (
        <Box sx={{ mt: 2, borderTop: 1, borderColor: 'divider', pt: 2 }}>
          <Typography component="h3" sx={{ ...smallHeading, mb: 0.5 }}>{t('Booked somewhere else')}</Typography>
          <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 0.5, typography: 'body1' }}>
            {elsewhere.map((area) => (
              <li key={area.id}>
                {area.booking?.link
                  ? <Link href={area.booking.link} target="_blank" rel="noopener noreferrer" sx={{ fontWeight: 600, textUnderlineOffset: 4 }}>{area.name}</Link>
                  : <Box component="span" sx={{ fontWeight: 600 }}>{area.name}</Box>}
                {area.booking?.notes && <Typography component="span" variant="body2" sx={{ ...muted, display: 'block' }}>{area.booking.notes}</Typography>}
              </li>
            ))}
          </Box>
        </Box>
      )}
    </Card>
  )
}
