import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAreas, useDraws, useMembers, useReservations, useTakenSlotsOf, useUnits } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission, type Reservation } from '../../api/types'
import { useAddress } from '../../app/routing/address'
import { useCurrentUser } from '../../app/session/me'
import { Button } from '../../components/design-system/button/Button'
import { Card } from '../../components/design-system/card/Card'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Icon } from '../../components/design-system/icon/Icon'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { Page } from '../../components/design-system/page/Page'
import { Skeleton } from '../../components/design-system/skeleton/Skeleton'
import { Split } from '../../components/design-system/split/Split'
import { monthName, todayISO } from '../../lib/dates'
import { unitLabel } from '../../lib/labels'
import { AreaCards, areaDetails } from '../../components/features/reservations/AreaCards'
import { dayFrom, monthFrom } from '../../components/features/reservations/bookingAddress'
import { BookingCalendar, emptyDay, type BookingDay } from '../../components/features/reservations/BookingCalendar'
import { BookingPanel, type PanelTab } from '../../components/features/reservations/BookingPanel'
import { NewBookingCard } from '../../components/features/reservations/NewBookingCard'
import { drawOf, isOpen, rivalsOf, type OtherSlot } from '../../components/features/reservations/reservations'

/**
 * The bookings of the common areas. The team sees first what waits for its answer, the areas, and the month with what
 * each day holds; a resident sees their own bookings and, of the other units, only which days are taken.
 * @remarks The address keeps the area shown (`showing`), the month of the calendar, the day picked and the tab of the
 * panel. `area` is another thing: a link from the areas that opens the request for that area.
 */
export function ReservationsPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const team = me.can(Permission.BuildingWrite)
  const address = useAddress()
  const askedArea = address.text('area')
  const today = todayISO()
  const [asking, setAsking] = useState(askedArea !== '')
  const day = dayFrom(address.text('day')) ?? today
  const month = monthFrom(address.text('month')) ?? day.slice(0, 7)
  const tab = address.oneOf<PanelTab>('tab', ['first', 'day'], 'first')
  const setMonth = (next: string) => address.change({ month: next })
  const setTab = (next: PanelTab) => address.change({ tab: next === 'first' ? null : next })
  const setAreaId = (next: string) => address.change({ showing: next })

  const areas = useAreas()
  const reservations = useReservations()
  const draws = useDraws()
  const members = useMembers(team && me.can(Permission.MembersRead))
  const units = useUnits(team && me.can(Permission.UnitsRead))
  const bookable = (areas.data ?? []).filter((a) => a.booking?.mode === 'Team')
  const elsewhere = (areas.data ?? []).filter((a) => a.booking?.mode === 'Elsewhere')
  const taken = useTakenSlotsOf(team ? [] : bookable.map((a) => a.id))
  // An area that is not bookable here, from an old link, shows them all rather than nothing.
  const showing = address.text('showing')
  const areaId = bookable.some((a) => a.id === showing) ? showing : ''

  function close() {
    setAsking(false)
    if (askedArea) address.change({ area: null })
  }

  if (asking) {
    return (
      <Page>
        <PageHeader title={t('New booking')}>
          <Button variant="outlined" color="inherit" startIcon={<Icon name="Back" size={18} />} onClick={close}>{t('Back to bookings')}</Button>
        </PageHeader>
        {areas.isPending && <Skeleton rows={4} />}
        {areas.isError && <ErrorNote>{errorMessage(areas.error)}</ErrorNote>}
        {areas.data && <Box sx={{ maxWidth: 820 }}><NewBookingCard bookable={bookable} elsewhere={elsewhere} initialAreaId={askedArea || areaId} /></Box>}
      </Page>
    )
  }

  const all = reservations.data ?? []
  const openDraws = (draws.data ?? []).filter((d) => d.open)
  const inArea = (id: string) => areaId === '' || id === areaId
  const shown = all.filter((r) => inArea(r.areaId))
  const held = shown.filter(isOpen)
  const first = team ? shown.filter((r) => r.status === 'Pending') : shown
  const ofDay = held.filter((r) => r.date === day)
  const drawsOfDay = (draws.data ?? []).filter((d) => d.date === day && inArea(d.areaId) && (d.open || team))

  // A resident learns which days other units hold, never who holds them; their own bookings are not counted twice.
  const othersEverywhere: OtherSlot[] = team ? [] : bookable.flatMap((area, i) => (taken[i]?.data ?? [])
    .filter((s) => !all.some((r) => r.mine && isOpen(r) && r.areaId === area.id && r.date === s.date && r.shift === s.shift))
    .map((s) => ({ areaId: area.id, areaName: area.name, date: s.date, shift: s.shift, waiting: s.waiting === true })))
  const others = othersEverywhere.filter((s) => inArea(s.areaId))

  const days: Record<string, BookingDay> = {}
  const at = (date: string) => (days[date] ??= { ...emptyDay })
  for (const r of held) {
    if (r.status === 'Confirmed') at(r.date).confirmed += 1
    else at(r.date).waiting += 1
  }
  for (const s of others) at(s.date).taken += 1
  for (const d of openDraws) if (inArea(d.areaId)) at(d.date).draw = d.title

  // What each area holds in the month on the calendar; a resident also counts the days other units hold.
  const ofMonth = (date: string) => date.startsWith(month)
  const counts = new Map(bookable.map((a) => [a.id,
    all.filter((r) => r.areaId === a.id && isOpen(r) && ofMonth(r.date)).length + othersEverywhere.filter((s) => s.areaId === a.id && ofMonth(s.date)).length]))
  const ofChosen = counts.get(areaId) ?? 0
  const inTheMonth = [...counts.values()].reduce((sum, count) => sum + count, 0)
  const names = new Map((members.data ?? []).map((m) => [m.userId, m.name]))
  const unitOf = new Map<string, string>()
  for (const unit of units.data ?? []) for (const r of unit.residents) if (!unitOf.has(r.userId)) unitOf.set(r.userId, unitLabel(unit))
  const rowOf = (r: Reservation) => team
    ? { who: names.get(r.userId), unit: unitOf.get(r.userId), rivals: rivalsOf(r, all), draw: drawOf(r, openDraws) }
    : { draw: drawOf(r, openDraws) }
  const chosen = bookable.find((a) => a.id === areaId)

  return (
    <Page>
      <PageHeader title={t('Bookings')}>
        {(bookable.length > 0 || elsewhere.length > 0) && <Button variant="contained" onClick={() => setAsking(true)}>{t('New booking')}</Button>}
      </PageHeader>

      {(areas.isPending || reservations.isPending) && <Skeleton rows={6} label={t('Loading the bookings')} />}
      {areas.isError && <ErrorNote>{errorMessage(areas.error)}</ErrorNote>}
      {reservations.isError && <ErrorNote>{errorMessage(reservations.error)}</ErrorNote>}

      {areas.data && reservations.data && (
        <>
          {bookable.length > 0 && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <AreaCards areas={bookable} selected={areaId} onSelect={setAreaId} counts={counts} />
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                {chosen
                  ? <><Box component="b" sx={{ color: 'text.primary', fontWeight: 600 }}>{chosen.name}</Box> · {[areaDetails(chosen, t), t('{{count}} bookings in {{month}}', { count: ofChosen, month: monthName(month) })].filter(Boolean).join(' · ')}{chosen.booking?.notes && <Box component="span" sx={{ display: 'block', whiteSpace: 'pre-line' }}>{chosen.booking.notes}</Box>}</>
                  : `${t('{{count}} areas', { count: bookable.length })} · ${t('{{count}} bookings in {{month}}', { count: inTheMonth, month: monthName(month) })}`}
              </Typography>
            </Box>
          )}

          <Split asideFirst aside={
            <BookingPanel team={team} tab={tab} onTab={setTab} first={first} day={day} today={today} ofDay={ofDay}
              othersOfDay={others.filter((s) => s.date === day)} drawsOfDay={drawsOfDay} areas={bookable} areaId={areaId} rowOf={rowOf} />
          }>
            <Card>
              <BookingCalendar month={month} onMonth={setMonth} days={days} selected={day} today={today} showTaken={!team}
                onSelect={(chosenDay) => address.change({ day: chosenDay, tab: 'day' })} />
            </Card>
          </Split>
        </>
      )}
    </Page>
  )
}
