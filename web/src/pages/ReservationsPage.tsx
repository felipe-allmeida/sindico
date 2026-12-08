import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useAreas, useAskReservation, useDecideReservation, useDrawAction, useDraws, useMembers, useReservations, useSaveDraw, useTakenSlots } from '../api/queries'
import { errorMessage } from '../api/client'
import { Permission, type CommonArea, type Draw, type Reservation } from '../api/types'
import { useCurrentUser } from '../app/me'
import { Button, Card, Done, ErrorNote, Field, Loading, cx, inputClass } from '../components/ui'
import { MonthCalendar, noMarks, type DayMarks } from '../components/calendar'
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
  const draws = useDraws()
  const bookable = (areas.data ?? []).filter((a) => a.booking?.mode === 'Team')
  const elsewhere = (areas.data ?? []).filter((a) => a.booking?.mode === 'Elsewhere')
  const all = reservations.data ?? []
  const mine = all.filter((r) => r.mine)
  const waiting = all.filter((r) => r.status === 'Pending')
  const openDraws = (draws.data ?? []).filter((d) => d.open)
  const context = (r: Reservation) => ({ rivals: rivalsOf(r, all), draw: drawOf(r, openDraws) })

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
                : <ul className="flex flex-col divide-y divide-line">{waiting.map((r) => <li key={r.id} className="py-3 first:pt-0 last:pb-0"><Line reservation={r} team {...context(r)} /></li>)}</ul>}
            </Card>
          )}

          {team && <Agenda areas={bookable} reservations={all} draws={draws.data ?? []} />}
          <Card title={t('My bookings')}>
            {mine.length === 0
              ? <p className="text-muted">{t('You have no booking ahead.')}</p>
              : <ul className="flex flex-col divide-y divide-line">{mine.map((r) => <li key={r.id} className="py-3 first:pt-0 last:pb-0"><Line reservation={r} draw={drawOf(r, openDraws)} /></li>)}</ul>}
          </Card>
          </div>
        </div>
      )}
    </div>
  )
}

/** How many other bookings wait for the same day or shift of the same area. */
function rivalsOf(r: Reservation, all: Reservation[]) {
  if (r.status !== 'Pending') return 0
  return all.filter((o) => o.id !== r.id && o.status === 'Pending' && o.areaId === r.areaId && o.date === r.date && o.shift === r.shift).length
}

function drawOf(r: Reservation, open: Draw[]) {
  return r.status === 'Pending' ? open.find((d) => d.areaId === r.areaId && d.date === r.date) : undefined
}

/** The calendar of the team: what each day holds, and, for the day chosen, its bookings and its draw. */
function Agenda({ areas, reservations, draws }: { areas: CommonArea[]; reservations: Reservation[]; draws: Draw[] }) {
  const { t } = useTranslation()
  const today = todayISO()
  const [areaId, setAreaId] = useState('')
  const [month, setMonth] = useState(today.slice(0, 7))
  const [day, setDay] = useState(today)
  const shown = reservations.filter((r) => (areaId === '' || r.areaId === areaId) && (r.status === 'Pending' || r.status === 'Confirmed'))
  const shownDraws = draws.filter((d) => areaId === '' || d.areaId === areaId)
  const openDraws = draws.filter((d) => d.open)

  const marks: Record<string, DayMarks> = {}
  const at = (date: string) => (marks[date] ??= { ...noMarks })
  const slots = new Map<string, number>()
  for (const r of shown) {
    if (r.status === 'Confirmed') { at(r.date).confirmed += 1; continue }
    at(r.date).waiting += 1
    const slot = `${r.areaId}|${r.date}|${r.shift}`
    slots.set(slot, (slots.get(slot) ?? 0) + 1)
    if (slots.get(slot) === 2 && !drawOf(r, openDraws)) at(r.date).conflicts += 1
  }
  for (const d of shownDraws) if (d.open) at(d.date).draw = d.title

  const ofDay = shown.filter((r) => r.date === day)
  const drawsOfDay = shownDraws.filter((d) => d.date === day)

  return (
    <Card title={t('Agenda')} action={areas.length > 1 ? (
      <select className={cx(inputClass, 'w-auto py-1.5')} aria-label={t('Area of the agenda')} value={areaId} onChange={(e) => setAreaId(e.target.value)}>
        <option value="">{t('All areas')}</option>
        {areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
      </select>
    ) : undefined}>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
        <MonthCalendar month={month} onMonth={setMonth} marks={marks} selected={day} onSelect={setDay} today={today} />
        <section className="flex flex-col gap-3" aria-label={t('Day chosen')}>
          <h3 className="text-[17px] font-semibold first-letter:uppercase">{fullDate(day)}</h3>
          {drawsOfDay.map((d) => <DrawLine key={d.id} draw={d} />)}
          {ofDay.length === 0 && drawsOfDay.length === 0 && <p className="text-muted">{day < today ? t('Nothing kept for this day.') : t('Free day: no booking and no request.')}</p>}
          {ofDay.length > 0 && (
            <ul className="flex flex-col divide-y divide-line">
              {ofDay.map((r) => <li key={r.id} className="py-3 first:pt-0 last:pb-0"><Line reservation={r} team rivals={rivalsOf(r, reservations)} draw={drawOf(r, openDraws)} /></li>)}
            </ul>
          )}
          {day >= today && areas.length > 0 && <DrawForm key={`${day}-${areaId}`} areas={areas} areaId={areaId} day={day} />}
        </section>
      </div>
    </Card>
  )
}

/** A draw of the day chosen: how many people entered, and running or taking it back. */
function DrawLine({ draw }: { draw: Draw }) {
  const { t } = useTranslation()
  const act = useDrawAction()
  const [sure, setSure] = useState(false)
  const name = `${draw.title}, ${draw.areaName}`

  return (
    <div className="flex flex-col gap-1.5 rounded-xl border border-line p-3">
      <h4 className="font-semibold">{t('Draw: {{title}}', { title: draw.title })}</h4>
      <p className="text-[14px] text-muted">
        {draw.areaName} · {draw.open ? t('{{count}} requests entered', { count: draw.entries ?? 0 }) : t('Draw already run.')}
      </p>
      {act.isError && <ErrorNote>{errorMessage(act.error)}</ErrorNote>}
      {draw.open && !sure && (
        <div className="mt-1 flex flex-wrap gap-2">
          <Button disabled={act.isPending} onClick={() => setSure(true)} aria-label={t('Run the draw of {{name}}', { name })}>{t('Run the draw')}</Button>
          <Button variant="ghost" disabled={act.isPending} onClick={() => act.mutate({ id: draw.id, action: 'remove' })} aria-label={t('Take back the draw of {{name}}', { name })}>{t('Take back the draw')}</Button>
        </div>
      )}
      {draw.open && sure && (
        <div className="mt-1 flex flex-col gap-2">
          <p className="text-[14px]">{t('The draw picks one request for the day, or one for each shift, and refuses the others. Everyone is told on WhatsApp. It cannot be undone.')}</p>
          <div className="flex flex-wrap gap-2">
            <Button disabled={act.isPending} onClick={() => act.mutate({ id: draw.id, action: 'run' })}>{t('Run it now')}</Button>
            <Button variant="ghost" disabled={act.isPending} onClick={() => setSure(false)}>{t('Go back')}</Button>
          </div>
        </div>
      )}
    </div>
  )
}

/** Marks the day chosen as given by a draw, for one area. */
function DrawForm({ areas, areaId, day }: { areas: CommonArea[]; areaId: string; day: string }) {
  const { t } = useTranslation()
  const save = useSaveDraw()
  const [open, setOpen] = useState(false)
  const [area, setArea] = useState(areaId || areas[0]!.id)
  const [title, setTitle] = useState('')
  const [missing, setMissing] = useState(false)

  if (!open) return <Button variant="ghost" className="w-fit" onClick={() => setOpen(true)}>{t('Give this day by a draw')}</Button>

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setMissing(title.trim() === '')
    if (title.trim() === '') return
    const saved = await save.mutateAsync({ areaId: area, date: day, title }).catch(() => null)
    if (saved) setOpen(false)
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3 rounded-xl border border-line p-3">
      <p className="text-[14px] text-muted">{t('Who asks for this day waits. When you run the draw, one request is picked and the others are refused.')}</p>
      {areas.length > 1 && (
        <Field label={t('Area of the draw')} htmlFor="draw-area">
          <select id="draw-area" className={inputClass} value={area} onChange={(e) => setArea(e.target.value)}>
            {areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </Field>
      )}
      <Field label={t('What the day is')} htmlFor="draw-title" hint={t('Example: the party of the New Year.')} error={missing ? t('Tell what the day is.') : undefined}>
        <input id="draw-title" className={inputClass} maxLength={60} aria-invalid={missing} value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      {save.isError && <ErrorNote>{errorMessage(save.error)}</ErrorNote>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={save.isPending}>{t('Mark the draw')}</Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>{t('Go back')}</Button>
      </div>
    </form>
  )
}

function statusLabel(t: (key: string) => string, status: Reservation['status']) {
  return { Pending: t('Waiting for approval'), Confirmed: t('Confirmed'), Refused: t('Not approved'), Cancelled: t('Cancelled') }[status]
}

/** One booking: the area, the day and shift, how it stands and what can be done about it. */
function Line({ reservation: r, team = false, rivals = 0, draw }: { reservation: Reservation; team?: boolean; rivals?: number; draw?: Draw }) {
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
      {r.cause === 'OtherConfirmed' && <p className="text-[14px]">{t('Another booking was confirmed for it.')}</p>}
      {r.cause === 'NotDrawn' && <p className="text-[14px]">{t('The day went to a draw and this request was not drawn.')}</p>}
      {draw && <p className="text-[14px] font-semibold">{t('Waits for the draw: {{title}}', { title: draw.title })}</p>}
      {team && !draw && rivals > 0 && (
        <p className="text-[14px] font-semibold text-danger">{t('{{count}} more requests for the same slot. Confirming one refuses the others.', { count: rivals })}</p>
      )}
      {decide.isError && <ErrorNote>{errorMessage(decide.error)}</ErrorNote>}
      {open && team && !r.mine && (
        <input className={inputClass} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)}
          placeholder={t('Reason, if you refuse or cancel (optional)')} aria-label={t('Reason for {{name}}', { name })} />
      )}
      {open && (
        <div className="mt-1 flex flex-wrap gap-2">
          {team && r.status === 'Pending' && <>
            {!draw && <Button disabled={decide.isPending} onClick={() => decide.mutate({ id: r.id, action: 'confirm' })} aria-label={t('Confirm {{name}}', { name })}>{t('Confirm')}</Button>}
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
  const [done, setDone] = useState<{ status: Reservation['status']; draw: boolean } | null>(null)
  const draws = useDraws()
  const area = areas.find((a) => a.id === areaId) ?? areas[0]!
  const byShift = area.booking?.period === 'Shift'
  const taken = useTakenSlots(area.id)
  const draw = (draws.data ?? []).find((d) => d.open && d.areaId === area.id && d.date === date)
  const atOnce = area.booking?.needsApproval === false && !draw
  const thatDay = (taken.data ?? []).filter((slot) => slot.date === date)
  // A slot people only wait for can still be asked for, unless the area confirms at once: then it is held.
  const takenThatDay = thatDay.filter((slot) => !slot.waiting || atOnce).map((slot) => slot.shift)
  const askedThatDay = thatDay.some((slot) => slot.waiting && !atOnce && (!byShift || slot.shift === shift))
  const dayTaken = !byShift && takenThatDay.length > 0
  const limit = area.booking?.maxPerMonth ?? null

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    const incomplete = date === '' || (byShift && shift === '')
    setMissing(incomplete)
    setDone(null)
    if (incomplete || dayTaken) return
    const saved = await ask.mutateAsync({ areaId: area.id, date, shift: byShift ? shift : null, note }).catch(() => null)
    if (!saved) return
    setDone({ status: saved.status, draw: draw !== undefined })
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
      {draw && <p className="text-[14px] font-semibold">{t('This day is given by a draw ({{title}}). Your request enters the draw.', { title: draw.title })}</p>}
      {!draw && askedThatDay && <p className="text-[14px] font-semibold">{t('Someone already asked for it. The management team chooses which request to confirm.')}</p>}
      {limit !== null && <p className="text-[14px] text-muted">{t('Each person can have up to {{count}} bookings of this area in a month.', { count: limit })}</p>}
      <p className="text-[14px] text-muted">
        {area.booking?.needsApproval === false ? t('A free day or shift is confirmed at once.') : t('The management team confirms each booking.')}
      </p>
      {ask.isError && <ErrorNote>{errorMessage(ask.error)}</ErrorNote>}
      {done && <Done>{done.status === 'Confirmed' ? t('Booking confirmed.') : done.draw ? t('Request kept. You will be told the result of the draw.') : t('Booking asked for. The management team will confirm it.')}</Done>}
      <Button type="submit" disabled={ask.isPending} className="w-fit">{ask.isPending ? t('Sending…') : t('Book')}</Button>
    </form>
  )
}
