import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useAreas, useAskReservation, useDecideReservation, useMembers, useReservations, useTakenSlots } from '../api/queries'
import { errorMessage } from '../api/client'
import { Permission, type CommonArea, type Reservation } from '../api/types'
import { useCurrentUser } from '../app/me'
import { Button, Card, Done, ErrorNote, Field, Loading, cx, inputClass } from '../components/ui'
import { fullDate, todayISO } from '../lib/dates'

const tone: Record<Reservation['status'], string> = {
  Confirmed: 'bg-good-soft text-good',
  Pending: 'border border-warn text-warn',
  Refused: 'bg-danger-soft text-danger',
  Cancelled: 'bg-danger-soft text-danger',
}

/** The bookings of the common areas: asking for one, following your own, and the agenda the team decides on. */
export function ReservationsPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const team = me.can(Permission.BuildingWrite)
  const areas = useAreas()
  const reservations = useReservations()
  const bookable = (areas.data ?? []).filter((a) => a.booking?.mode === 'Team')
  const elsewhere = (areas.data ?? []).filter((a) => a.booking?.mode === 'Elsewhere')
  const all = reservations.data ?? []
  const mine = all.filter((r) => r.mine)
  const waiting = all.filter((r) => r.status === 'Pending')
  const agenda = all.filter((r) => r.status === 'Confirmed')

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="text-[32px] leading-tight">{t('Bookings')}</h1>
        <p className="text-muted">{t('Book a common area and follow what was decided.')}</p>
      </header>

      {(areas.isPending || reservations.isPending) && <Loading />}
      {areas.isError && <ErrorNote>{errorMessage(areas.error)}</ErrorNote>}
      {reservations.isError && <ErrorNote>{errorMessage(reservations.error)}</ErrorNote>}

      {areas.data && reservations.data && (
        <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
          <Card title={t('New booking')}>
            {bookable.length > 0 ? <AskForm areas={bookable} /> : <p className="text-muted">{t('No area is booked here yet.')}</p>}
            {elsewhere.length > 0 && (
              <div className="mt-4 border-t border-line pt-4">
                <h3 className="mb-1 text-[15px] font-semibold">{t('Booked somewhere else')}</h3>
                <ul className="flex flex-col gap-1 text-[15px]">
                  {elsewhere.map((area) => (
                    <li key={area.id}>
                      {area.booking?.link
                        ? <a href={area.booking.link} target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-4">{area.name}</a>
                        : <span className="font-semibold">{area.name}</span>}
                      {area.booking?.notes && <span className="block text-[14px] text-muted">{area.booking.notes}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>

          {/* The lists share the rest of the width, one under the other, so no card leaves a hole beside it. */}
          <div className="flex flex-col gap-3">
          {team && (
            <Card title={t('Waiting for approval')}>
              {waiting.length === 0
                ? <p className="text-muted">{t('No booking is waiting.')}</p>
                : <ul className="flex flex-col divide-y divide-line">{waiting.map((r) => <li key={r.id} className="py-3 first:pt-0 last:pb-0"><Line reservation={r} team /></li>)}</ul>}
            </Card>
          )}

          {team && (
            <Card title={t('Agenda')}>
              {agenda.length === 0
                ? <p className="text-muted">{t('No confirmed booking ahead.')}</p>
                : <ul className="flex flex-col divide-y divide-line">{agenda.map((r) => <li key={r.id} className="py-3 first:pt-0 last:pb-0"><Line reservation={r} team /></li>)}</ul>}
            </Card>
          )}
          <Card title={t('My bookings')}>
            {mine.length === 0
              ? <p className="text-muted">{t('You have no booking ahead.')}</p>
              : <ul className="flex flex-col divide-y divide-line">{mine.map((r) => <li key={r.id} className="py-3 first:pt-0 last:pb-0"><Line reservation={r} /></li>)}</ul>}
          </Card>
          </div>
        </div>
      )}
    </div>
  )
}

function statusLabel(t: (key: string) => string, status: Reservation['status']) {
  return { Pending: t('Waiting for approval'), Confirmed: t('Confirmed'), Refused: t('Not approved'), Cancelled: t('Cancelled') }[status]
}

/** One booking: the area, the day and shift, how it stands and what can be done about it. */
function Line({ reservation: r, team = false }: { reservation: Reservation; team?: boolean }) {
  const { t } = useTranslation()
  const decide = useDecideReservation()
  const members = useMembers(team)
  const [reason, setReason] = useState('')
  const open = r.status === 'Pending' || r.status === 'Confirmed'
  const who = team ? (members.data?.find((m) => m.userId === r.userId)?.name ?? t('Person of the building')) : null
  const when = `${fullDate(r.date)}${r.shift ? ` · ${r.shift} (${r.shiftHours.replace('-', '–')})` : ''}`
  const name = `${r.areaName}, ${fullDate(r.date)}`

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">{r.areaName}</h3>
        <span className={cx('rounded-full px-2.5 py-0.5 text-[13px] font-semibold', tone[r.status])}>{statusLabel(t, r.status)}</span>
      </div>
      <p className="text-[15px]">{when}</p>
      {who && <p className="text-[14px] text-muted">{t('For {{name}}', { name: who })}</p>}
      {r.note && <p className="whitespace-pre-line text-[14px] text-muted">{r.note}</p>}
      {r.answer && <p className="text-[14px]">{t('Reason: {{reason}}', { reason: r.answer })}</p>}
      {decide.isError && <ErrorNote>{errorMessage(decide.error)}</ErrorNote>}
      {open && team && !r.mine && (
        <input className={inputClass} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)}
          placeholder={t('Reason, if you refuse or cancel (optional)')} aria-label={t('Reason for {{name}}', { name })} />
      )}
      {open && (
        <div className="mt-1 flex flex-wrap gap-2">
          {team && r.status === 'Pending' && <>
            <Button disabled={decide.isPending} onClick={() => decide.mutate({ id: r.id, action: 'confirm' })} aria-label={t('Confirm {{name}}', { name })}>{t('Confirm')}</Button>
            <Button variant="ghost" disabled={decide.isPending} onClick={() => decide.mutate({ id: r.id, action: 'refuse', reason })} aria-label={t('Refuse {{name}}', { name })}>{t('Refuse')}</Button>
          </>}
          {(r.mine || (team && r.status === 'Confirmed')) && (
            <Button variant="ghost" disabled={decide.isPending} onClick={() => decide.mutate({ id: r.id, action: 'cancel', reason })} aria-label={t('Cancel {{name}}', { name })}>{t('Cancel booking')}</Button>
          )}
        </div>
      )}
    </div>
  )
}

function AskForm({ areas }: { areas: CommonArea[] }) {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const ask = useAskReservation()
  const [areaId, setAreaId] = useState(areas.find((a) => a.id === params.get('area'))?.id ?? areas[0]!.id)
  const [date, setDate] = useState('')
  const [shift, setShift] = useState('')
  const [note, setNote] = useState('')
  const [missing, setMissing] = useState(false)
  const [done, setDone] = useState<Reservation | null>(null)
  const area = areas.find((a) => a.id === areaId) ?? areas[0]!
  const byShift = area.booking?.period === 'Shift'
  const taken = useTakenSlots(area.id)
  const takenThatDay = (taken.data ?? []).filter((slot) => slot.date === date).map((slot) => slot.shift)
  const dayTaken = !byShift && takenThatDay.length > 0

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    const incomplete = date === '' || (byShift && shift === '')
    setMissing(incomplete)
    setDone(null)
    if (incomplete || dayTaken) return
    const saved = await ask.mutateAsync({ areaId: area.id, date, shift: byShift ? shift : null, note }).catch(() => null)
    if (!saved) return
    setDone(saved)
    setDate(''); setShift(''); setNote('')
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <Field label={t('Area')} htmlFor="booking-area">
        <select id="booking-area" className={inputClass} value={area.id} onChange={(e) => { setAreaId(e.target.value); setShift('') }}>
          {areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </Field>
      <div className={cx('grid gap-4', byShift && 'sm:grid-cols-2')}>
        <Field label={t('Day')} htmlFor="booking-date" error={missing ? t('Choose the day and, when the area has shifts, the shift.') : dayTaken ? t('This day is already booked.') : undefined}>
          <input id="booking-date" type="date" className={inputClass} min={todayISO()} value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        {byShift && (
          <Field label={t('Shift')} htmlFor="booking-shift">
            <select id="booking-shift" className={inputClass} value={shift} onChange={(e) => setShift(e.target.value)}>
              <option value="">{t('Choose')}</option>
              {area.booking!.shifts.map((s) => (
                <option key={s.name} value={s.name} disabled={takenThatDay.includes(s.name)}>
                  {`${s.name} (${s.start}–${s.end})`}{takenThatDay.includes(s.name) ? ` · ${t('taken')}` : ''}
                </option>
              ))}
            </select>
          </Field>
        )}
      </div>
      <Field label={t('Note')} htmlFor="booking-note" hint={t('Optional. Something the management team should know.')}>
        <textarea id="booking-note" rows={2} className={inputClass} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      {area.booking?.notes && <p className="whitespace-pre-line text-[14px] text-muted">{area.booking.notes}</p>}
      <p className="text-[14px] text-muted">
        {area.booking?.needsApproval === false ? t('A free day or shift is confirmed at once.') : t('The management team confirms each booking.')}
      </p>
      {ask.isError && <ErrorNote>{errorMessage(ask.error)}</ErrorNote>}
      {done && <Done>{done.status === 'Confirmed' ? t('Booking confirmed.') : t('Booking asked for. The management team will confirm it.')}</Done>}
      <Button type="submit" disabled={ask.isPending} className="w-fit">{ask.isPending ? t('Sending…') : t('Book')}</Button>
    </form>
  )
}
