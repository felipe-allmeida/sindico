import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { Theme } from '@mui/material/styles'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useAreas, useAskReservation, useDecideReservation, useDrawAction, useDraws, useMembers, useReservations, useSaveDraw, useTakenSlots } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission, type CommonArea, type Draw, type Reservation } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { Button } from '../../components/design-system/button/Button'
import { Card } from '../../components/design-system/card/Card'
import { Confirm } from '../../components/design-system/confirm/Confirm'
import { Done, useDone } from '../../components/design-system/done/Done'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Field } from '../../components/design-system/field/Field'
import { Loading } from '../../components/design-system/loading/Loading'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { List } from '../../components/design-system/list/List'
import { ListItem } from '../../components/design-system/list-item/ListItem'
import { StatusTag } from '../../components/design-system/status-tag/StatusTag'
import { Select } from '../../components/design-system/select/Select'
import { Input } from '../../components/design-system/input/Input'
import { Textarea } from '../../components/design-system/textarea/Textarea'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { Page } from '../../components/design-system/page/Page'
import { Split } from '../../components/design-system/split/Split'
import { MonthCalendar, noMarks, type DayMarks } from '../../components/design-system/month-calendar/MonthCalendar'
import { fullDate, todayISO } from '../../lib/dates'

const tone = { Confirmed: 'good', Pending: 'wait', Refused: 'bad', Cancelled: 'off' } as const

/** A note under a booking or a field, in the muted colour. */
const muted = { color: 'text.secondary' } as const
/** A heading the size of the text around it, in the font of the headings. */
const smallHeading = { fontWeight: 600, fontFamily: (theme: Theme) => theme.typography.title.fontFamily } as const
/** A row of buttons that wraps on a narrow screen. */
const actions = { display: 'flex', flexWrap: 'wrap', gap: 1 } as const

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
            <Card title={t('New booking')}>
              {bookable.length > 0 ? <AskForm areas={bookable} /> : <Typography sx={muted}>{t('No area is booked here yet.')}</Typography>}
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
          }>
            {team && (
              <Card title={t('Waiting for approval')}>
                {waiting.length === 0
                  ? <EmptyState>{t('No booking is waiting.')}</EmptyState>
                  : <List dividers>{waiting.map((r) => <ListItem key={r.id}><Line reservation={r} team {...context(r)} /></ListItem>)}</List>}
              </Card>
            )}
          </Split>

          {team && <Agenda areas={bookable} reservations={all} draws={draws.data ?? []} />}
          <Card title={t('My bookings')}>
            {mine.length === 0
              ? <EmptyState>{t('You have no booking ahead.')}</EmptyState>
              : <List dividers>{mine.map((r) => <ListItem key={r.id}><Line reservation={r} draw={drawOf(r, openDraws)} /></ListItem>)}</List>}
          </Card>
        </>
      )}
    </Page>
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
    <Card title={t('Agenda')}>
      {areas.length > 1 && (
        <Box sx={{ mb: 2, maxWidth: { sm: 280 } }}>
          <Select id="agenda-area" label={t('Area of the agenda')} value={areaId} onChange={setAreaId}
            options={[{ value: '', label: t('All areas') }, ...areas.map((a) => ({ value: a.id, label: a.name }))]} />
        </Box>
      )}
      <Box sx={{ display: 'grid', alignItems: 'start', gap: 2.5, gridTemplateColumns: { xl: 'minmax(0, 1fr) minmax(0, 360px)' } }}>
        <MonthCalendar month={month} onMonth={setMonth} marks={marks} selected={day} onSelect={setDay} today={today} />
        <Stack component="section" aria-label={t('Day chosen')} sx={{ gap: 1.5 }}>
          <Typography variant="title" component="h3" sx={{ fontWeight: 600, '&::first-letter': { textTransform: 'uppercase' } }}>{fullDate(day)}</Typography>
          {drawsOfDay.map((d) => <DrawLine key={d.id} draw={d} />)}
          {ofDay.length === 0 && drawsOfDay.length === 0 && <Typography sx={muted}>{day < today ? t('Nothing kept for this day.') : t('Free day: no booking and no request.')}</Typography>}
          {ofDay.length > 0 && (
            <List dividers>
              {ofDay.map((r) => <ListItem key={r.id}><Line reservation={r} team rivals={rivalsOf(r, reservations)} draw={drawOf(r, openDraws)} /></ListItem>)}
            </List>
          )}
          {day >= today && areas.length > 0 && <DrawForm key={`${day}-${areaId}`} areas={areas} areaId={areaId} day={day} />}
        </Stack>
      </Box>
    </Card>
  )
}

/** A draw of the day chosen: how many people entered, and running or taking it back. */
function DrawLine({ draw }: { draw: Draw }) {
  const { t } = useTranslation()
  const act = useDrawAction()
  const name = `${draw.title}, ${draw.areaName}`

  return (
    <Stack sx={{ gap: 0.75, borderRadius: 1.5, border: 1, borderColor: 'divider', p: 1.5 }}>
      <Typography component="h4" sx={{ fontWeight: 600 }}>{t('Draw: {{title}}', { title: draw.title })}</Typography>
      <Typography variant="body2" sx={muted}>
        {draw.areaName} · {draw.open ? t('{{count}} requests entered', { count: draw.entries ?? 0 }) : t('Draw already run.')}
      </Typography>
      {act.isError && <ErrorNote>{errorMessage(act.error)}</ErrorNote>}
      {draw.open && (
        <Box sx={{ ...actions, mt: 0.5 }}>
          <Confirm as="primary" label={t('Run the draw')} name={t('Run the draw of {{name}}', { name })} yes={t('Run it now')} pending={act.isPending}
            question={t('The draw picks one request for the day, or one for each shift, and refuses the others. Everyone is told on WhatsApp. It cannot be undone.')}
            onConfirm={() => act.mutate({ id: draw.id, action: 'run' })} />
          <Confirm as="ghost" label={t('Take back the draw')} name={t('Take back the draw of {{name}}', { name })} yes={t('Yes, take it back')} pending={act.isPending}
            question={t('The day goes back to the usual rule. The requests already made are kept.')}
            onConfirm={() => act.mutate({ id: draw.id, action: 'remove' })} />
        </Box>
      )}
    </Stack>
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

  if (!open) return <Box><Button variant="outlined" color="inherit" onClick={() => setOpen(true)}>{t('Give this day by a draw')}</Button></Box>

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setMissing(title.trim() === '')
    if (title.trim() === '') return
    const saved = await save.mutateAsync({ areaId: area, date: day, title }).catch(() => null)
    if (saved) setOpen(false)
  }

  return (
    <Stack component="form" onSubmit={submit} noValidate sx={{ gap: 1.5, borderRadius: 1.5, border: 1, borderColor: 'divider', p: 1.5 }}>
      <Typography variant="body2" sx={muted}>{t('Who asks for this day waits. When you run the draw, one request is picked and the others are refused.')}</Typography>
      {areas.length > 1 && (
        <Select id="draw-area" label={t('Area of the draw')} value={area} onChange={setArea} options={areas.map((a) => ({ value: a.id, label: a.name }))} />
      )}
      <Field label={t('What the day is')} htmlFor="draw-title" hint={t('Example: the party of the New Year.')} error={missing ? t('Tell what the day is.') : undefined}>
        <Input id="draw-title" maxLength={60} aria-invalid={missing} value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      {save.isError && <ErrorNote>{errorMessage(save.error)}</ErrorNote>}
      <Box sx={actions}>
        <Button variant="contained" type="submit" fullWidth={false} disabled={save.isPending}>{t('Mark the draw')}</Button>
        <Button variant="outlined" color="inherit" onClick={() => setOpen(false)}>{t('Go back')}</Button>
      </Box>
    </Stack>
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
    <Stack sx={{ gap: 0.75 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
        <Typography component="h3" sx={smallHeading}>{r.areaName}</Typography>
        <StatusTag tone={tone[r.status]}>{statusLabel(t, r.status)}</StatusTag>
      </Box>
      <Typography>{when}</Typography>
      {who && <Typography variant="body2" sx={muted}>{t('For {{name}}', { name: who })}</Typography>}
      {r.note && <Typography variant="body2" sx={{ ...muted, whiteSpace: 'pre-line' }}>{r.note}</Typography>}
      {r.answer && <Typography variant="body2">{t('Reason: {{reason}}', { reason: r.answer })}</Typography>}
      {r.cause === 'OtherConfirmed' && <Typography variant="body2">{t('Another booking was confirmed for it.')}</Typography>}
      {r.cause === 'NotDrawn' && <Typography variant="body2">{t('The day went to a draw and this request was not drawn.')}</Typography>}
      {draw && <Typography variant="body2" sx={{ fontWeight: 600 }}>{t('Waits for the draw: {{title}}', { title: draw.title })}</Typography>}
      {team && !draw && rivals > 0 && (
        <Typography variant="body2" sx={{ fontWeight: 600, color: 'error.main' }}>{t('{{count}} more requests for the same slot. Confirming one refuses the others.', { count: rivals })}</Typography>
      )}
      {decide.isError && <ErrorNote>{errorMessage(decide.error)}</ErrorNote>}
      {open && team && !r.mine && (
        <Input maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)}
          placeholder={t('Reason, if you refuse or cancel (optional)')} aria-label={t('Reason for {{name}}', { name })} />
      )}
      {open && (
        <Box sx={{ ...actions, mt: 0.5 }}>
          {team && r.status === 'Pending' && <>
            {!draw && <Button variant="contained" disabled={decide.isPending} onClick={() => decide.mutate({ id: r.id, action: 'confirm' })} aria-label={t('Confirm {{name}}', { name })}>{t('Confirm')}</Button>}
            <Button variant="outlined" color="inherit" disabled={decide.isPending} onClick={() => decide.mutate({ id: r.id, action: 'refuse', reason })} aria-label={t('Refuse {{name}}', { name })}>{t('Refuse')}</Button>
          </>}
          {(r.mine || (team && r.status === 'Confirmed')) && (
            <Button variant="outlined" color="inherit" disabled={decide.isPending} onClick={() => decide.mutate({ id: r.id, action: 'cancel', reason })} aria-label={t('Cancel {{name}}', { name })}>{t('Cancel booking')}</Button>
          )}
        </Box>
      )}
    </Stack>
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
  const [done, setDone] = useDone(10000)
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
    setDone(saved.status === 'Confirmed' ? t('Booking confirmed.') : draw ? t('Request kept. You will be told the result of the draw.') : t('Booking asked for. The management team will confirm it.'))
    setDate(''); setShift(''); setNote('')
  }

  return (
    <Stack component="form" onSubmit={submit} noValidate sx={{ gap: 2 }}>
      <Select id="booking-area" label={t('Area')} value={area.id} onChange={(chosen) => { setAreaId(chosen); setShift('') }} options={areas.map((a) => ({ value: a.id, label: a.name }))} />
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: byShift ? { sm: 'repeat(2, minmax(0, 1fr))' } : undefined }}>
        <Field label={t('Day')} htmlFor="booking-date" error={missing ? t('Choose the day and, when the area has shifts, the shift.') : dayTaken ? t('This day is already booked.') : undefined}>
          <Input id="booking-date" type="date" min={todayISO()} value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        {byShift && (
          <Select id="booking-shift" label={t('Shift')} value={shift} onChange={setShift}
            options={[{ value: '', label: t('Choose') }, ...area.booking!.shifts.map((s) => ({
              value: s.name,
              label: `${s.name} (${s.start}–${s.end})${takenThatDay.includes(s.name) ? ` · ${t('taken')}` : ''}`,
              disabled: takenThatDay.includes(s.name),
            }))]} />
        )}
      </Box>
      <Field label={t('Note')} htmlFor="booking-note" hint={t('Optional. Something the management team should know.')}>
        <Textarea id="booking-note" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      {area.booking?.notes && <Typography variant="body2" sx={{ ...muted, whiteSpace: 'pre-line' }}>{area.booking.notes}</Typography>}
      {draw && <Typography variant="body2" sx={{ fontWeight: 600 }}>{t('This day is given by a draw ({{title}}). Your request enters the draw.', { title: draw.title })}</Typography>}
      {!draw && askedThatDay && <Typography variant="body2" sx={{ fontWeight: 600 }}>{t('Someone already asked for it. The management team chooses which request to confirm.')}</Typography>}
      {limit !== null && <Typography variant="body2" sx={muted}>{t('Each person can have up to {{count}} bookings of this area in a month.', { count: limit })}</Typography>}
      <Typography variant="body2" sx={muted}>
        {area.booking?.needsApproval === false ? t('A free day or shift is confirmed at once.') : t('The management team confirms each booking.')}
      </Typography>
      {ask.isError && <ErrorNote>{errorMessage(ask.error)}</ErrorNote>}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
        <Button variant="contained" type="submit" fullWidth={false} disabled={ask.isPending}>{ask.isPending ? t('Sending…') : t('Book')}</Button>
        {done && <Done>{done}</Done>}
      </Box>
    </Stack>
  )
}
