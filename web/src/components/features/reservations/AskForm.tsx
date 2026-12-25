import { Row } from '../../design-system/row/Row'
import { Column } from '../../design-system/column/Column'
import { type ReactElement, useState } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { useAskReservation, useDraws, useTakenSlots } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { CommonArea } from '../../../api/types'
import { Button } from '../../design-system/button/Button'
import { Done, useDone } from '../../design-system/done/Done'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Select } from '../../design-system/select/Select'
import { Input } from '../../design-system/input/Input'
import { Textarea } from '../../design-system/textarea/Textarea'
import { todayISO } from '../../../lib/dates'
import { muted } from './reservations'

type AskFormProps = {
  areas: CommonArea[]
  /** The area chosen when the form opens; the first one when none. */
  initialAreaId?: string
}

export function AskForm({ areas, initialAreaId = '' }: AskFormProps): ReactElement | null {
  const { t } = useTranslation()
  const ask = useAskReservation()
  const [areaId, setAreaId] = useState(areas.find((a) => a.id === initialAreaId)?.id ?? areas[0]!.id)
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
      <Row autoColumns={{ minWidth: 360 }} alignItems="flex-start">
        <Column><Stack spacing={2}>
          <Select id="booking-area" label={t('Area')} value={area.id} onChange={(chosen) => { setAreaId(chosen); setShift('') }} options={areas.map((a) => ({ value: a.id, label: a.name }))} />
          <Row spacing={2}>
            <Column sm={byShift ? 6 : 12}>
              <Field label={t('Day')} htmlFor="booking-date" error={missing ? t('Choose the day and, when the area has shifts, the shift.') : dayTaken ? t('This day is already booked.') : undefined}>
                <Input id="booking-date" type="date" min={todayISO()} value={date} onChange={(e) => setDate(e.target.value)} />
              </Field>
            </Column>
            {byShift && (
              <Column sm={6}>
                <Select id="booking-shift" label={t('Shift')} value={shift} onChange={setShift}
                  options={[{ value: '', label: t('Choose') }, ...area.booking!.shifts.map((s) => ({
                    value: s.name,
                    label: `${s.name} (${s.start}–${s.end})${takenThatDay.includes(s.name) ? ` · ${t('taken')}` : ''}`,
                    disabled: takenThatDay.includes(s.name),
                  }))]} />
              </Column>
            )}
          </Row>
        </Stack></Column>
        <Column><Stack spacing={2}>
          <Field label={t('Note')} htmlFor="booking-note" hint={t('Optional. Something the management team should know.')}>
            <Textarea id="booking-note" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </Stack></Column>
      </Row>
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
