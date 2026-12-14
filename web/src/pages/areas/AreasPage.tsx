import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { alpha, type Theme } from '@mui/material/styles'
import { useEffect, useState } from 'react'
import { Link as RouterLink } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useAreas } from '../../api/queries'
import { download, errorMessage } from '../../api/client'
import { Permission, type CommonArea } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { Button } from '../../components/design-system/button/Button'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Loading } from '../../components/design-system/loading/Loading'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { Page } from '../../components/design-system/page/Page'
import { photoPath, pill, smallLink, muted } from '../../components/features/areas/look'

/** How long each photo of an area stays on its card before the next one, in milliseconds. */
const photoTurn = 4000

export function AreasPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const writes = me.can(Permission.BuildingWrite)
  const areas = useAreas()

  return (
    <Page>
      <PageHeader title={t('Common areas')} description={t('Hours, capacity and rules of the shared spaces. The WhatsApp assistant answers residents from what is registered here.')}>
      {writes && (
        <Button variant="contained" to="/areas/new">{t('Add area')}</Button>
      )}
      </PageHeader>

      {areas.isPending && <Loading />}
      {areas.isError && <ErrorNote>{errorMessage(areas.error)}</ErrorNote>}
      {areas.data?.length === 0 && <EmptyState>{t('No common areas yet.')}</EmptyState>}
      {/* The cards share the width of the screen and each row has one height, so no card leaves a hole under it. */}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 320px), 1fr))', gap: 1.5 }}>
        {areas.data?.map((area) => <AreaCard key={area.id} area={area} writes={writes} />)}
      </Box>
    </Page>
  )
}

/** One area as a card: its photos on top, one at a time, and what is registered about it below. */
function AreaCard({ area, writes }: { area: CommonArea; writes: boolean }) {
  const { t } = useTranslation()

  return (
    <Box component="article" sx={{ display: 'flex', flexDirection: 'column', overflow: 'hidden', borderRadius: 2, border: 1, borderColor: 'divider', bgcolor: 'background.paper' }}>
      <AreaCover area={area} />
      <Stack sx={{ flex: 1, gap: 1.5, p: 2.5 }}>
        <Typography variant="title" component="h2">{area.name}</Typography>
        <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: '100px minmax(0, 1fr)', columnGap: 2, rowGap: 1, typography: 'body1' }}>
          <Box component="dt" sx={muted}>{t('Hours')}</Box>
          <Box component="dd" sx={{ m: 0 }}>{area.hours || t('Not informed')}</Box>
          <Box component="dt" sx={muted}>{t('Capacity')}</Box>
          <Box component="dd" sx={{ m: 0 }}>{area.capacity === null ? t('Not informed') : t('{{count}} people', { count: area.capacity })}</Box>
          <Box component="dt" sx={muted}>{t('Booking')}</Box>
          <Box component="dd" sx={{ m: 0 }}><BookingLine area={area} /></Box>
          {area.rules && <>
            <Box component="dt" sx={muted}>{t('Rules')}</Box>
            <Box component="dd" sx={{ m: 0, whiteSpace: 'pre-line' }}>{area.rules}</Box>
          </>}
        </Box>
        {writes && (
          <Typography component={RouterLink} to={`/areas/${area.id}`} aria-label={t('Edit {{name}}', { name: area.name })} variant="body2" sx={{ ...pill, mt: 'auto' }}>
            {t('Edit')}
          </Typography>
        )}
      </Stack>
    </Box>
  )
}

/** The top of a card: the photos of the area taking turns, or a note when it has none. */
function AreaCover({ area }: { area: CommonArea }) {
  const { t } = useTranslation()
  const photos = area.photos ?? []
  const [turn, setTurn] = useState(0)
  const [held, setHeld] = useState(false)
  const shown = photos.length === 0 ? null : photos[turn % photos.length]

  useEffect(() => {
    if (photos.length < 2 || held) return
    const timer = setInterval(() => setTurn((n) => n + 1), photoTurn)
    return () => clearInterval(timer)
  }, [photos.length, held])

  // The same address the thumbnails use, so a photo is fetched once.
  const path = shown ? photoPath(area.id, shown.id) : ''
  const photo = useQuery({
    queryKey: ['photo', path],
    queryFn: async () => URL.createObjectURL(await download(path)),
    enabled: shown !== null,
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  })

  return (
    <Box sx={{ position: 'relative', aspectRatio: '16 / 10', bgcolor: 'background.default' }} onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)}>
      {shown === null && <Typography variant="body2" sx={coverNote}>{t('No photo yet')}</Typography>}
      {shown !== null && photo.isError && <Typography variant="body2" sx={coverNote}>{t('Photo unavailable')}</Typography>}
      {shown !== null && photo.data && (
        <Box component="a" href={photo.data} target="_blank" rel="noopener" sx={{ display: 'block', height: '100%' }}>
          <Box component="img" src={photo.data} alt={t('Photo of {{name}}', { name: area.name })} sx={{ display: 'block', height: '100%', width: '100%', objectFit: 'cover' }} />
        </Box>
      )}
      {photos.length > 1 && (
        <Box sx={{ position: 'absolute', left: 0, right: 0, bottom: 8, display: 'flex', justifyContent: 'center', gap: 0.75 }}>
          {photos.map((p, i) => (
            <ButtonBase key={p.id} type="button" onClick={() => setTurn(i)} aria-current={i === turn % photos.length}
              aria-label={t('Photo {{number}} of {{total}}', { number: i + 1, total: photos.length })}
              sx={(theme: Theme) => ({
                width: 10, height: 10, borderRadius: 999, border: 1, borderColor: alpha(theme.palette.common.white, 0.8),
                bgcolor: i === turn % photos.length ? 'common.white' : alpha(theme.palette.common.black, 0.4),
              })} />
          ))}
        </Box>
      )}
    </Box>
  )
}

/** What the top of a card says in the place of a photo, in its middle. */
const coverNote = { display: 'grid', height: '100%', placeItems: 'center', color: 'text.secondary' } as const

/** How the area is booked, in a line or two: with the team and for which period, or where else, with the link. */
function BookingLine({ area }: { area: CommonArea }) {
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
