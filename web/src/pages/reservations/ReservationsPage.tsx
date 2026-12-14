import { useTranslation } from 'react-i18next'
import { useAreas, useDraws, useReservations } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission, type Reservation } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Loading } from '../../components/design-system/loading/Loading'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { Page } from '../../components/design-system/page/Page'
import { Split } from '../../components/design-system/split/Split'
import { rivalsOf, drawOf } from '../../components/features/reservations/reservations'
import { NewBookingCard } from '../../components/features/reservations/NewBookingCard'
import { PendingBookingsCard } from '../../components/features/reservations/PendingBookingsCard'
import { Agenda } from '../../components/features/reservations/Agenda'
import { MyBookingsCard } from '../../components/features/reservations/MyBookingsCard'

/** The bookings of the common areas: asking for one, following your own, and the agenda the team decides on. */
export function ReservationsPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const team = me.can(Permission.BuildingWrite)
  const areas = useAreas()
  const reservations = useReservations()
  const draws = useDraws()
  const bookable = (areas.data ?? []).filter((a) => a.booking?.mode === 'Team')
  const elsewhere = (areas.data ?? []).filter((a) => a.booking?.mode === 'Elsewhere')
  const all = reservations.data ?? []
  const mine = all.filter((r) => r.mine)
  const waiting = all.filter((r) => r.status === 'Pending')
  const openDraws = (draws.data ?? []).filter((d) => d.open)
  const context = (r: Reservation) => ({ rivals: rivalsOf(r, all), draw: drawOf(r, openDraws) })

  return (
    <Page>
      <PageHeader title={t('Bookings')} description={t('Book a common area and follow what was decided.')} />

      {(areas.isPending || reservations.isPending) && <Loading />}
      {areas.isError && <ErrorNote>{errorMessage(areas.error)}</ErrorNote>}
      {reservations.isError && <ErrorNote>{errorMessage(reservations.error)}</ErrorNote>}

      {areas.data && reservations.data && (
        <>
          <Split side="left" aside={
            <NewBookingCard bookable={bookable} elsewhere={elsewhere} />
          }>
            {team && (
              <PendingBookingsCard waiting={waiting} context={context} />
            )}
          </Split>

          {team && <Agenda areas={bookable} reservations={all} draws={draws.data ?? []} />}
          <MyBookingsCard mine={mine} openDraws={openDraws} />
        </>
      )}
    </Page>
  )
}
