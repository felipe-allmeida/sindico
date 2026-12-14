import { Row } from '../../design-system/row/Row'
import { Column } from '../../design-system/column/Column'
import { type ReactElement, useState } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import type { CommonArea, Draw, Reservation } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { List } from '../../design-system/list/List'
import { ListItem } from '../../design-system/list-item/ListItem'
import { Select } from '../../design-system/select/Select'
import { MonthCalendar, noMarks, type DayMarks } from '../../design-system/month-calendar/MonthCalendar'
import { fullDate, todayISO } from '../../../lib/dates'
import { drawOf, muted, rivalsOf } from './reservations'
import { DrawLine } from './DrawLine'
import { Line } from './Line'
import { DrawForm } from './DrawForm'

type AgendaProps = {
  areas: CommonArea[]
  reservations: Reservation[]
  draws: Draw[]
}

/** The calendar of the team: what each day holds, and, for the day chosen, its bookings and its draw. */
export function Agenda({ areas, reservations, draws }: AgendaProps): ReactElement {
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
      <Row spacing={2.5} alignItems="flex-start">
        <Column xl={8}>
          <MonthCalendar month={month} onMonth={setMonth} marks={marks} selected={day} onSelect={setDay} today={today} />
        </Column>
        <Column xl={4}>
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
        </Column>
      </Row>
    </Card>
  )
}
