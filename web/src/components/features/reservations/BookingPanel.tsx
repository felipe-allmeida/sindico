import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactElement, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { CommonArea, Draw, Reservation } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { EmptyState } from '../../design-system/empty-state/EmptyState'
import { List } from '../../design-system/list/List'
import { ListItem } from '../../design-system/list-item/ListItem'
import { StatusTag } from '../../design-system/status-tag/StatusTag'
import { Tabs } from '../../design-system/tabs/Tabs'
import { BookingRow } from './BookingRow'
import { DrawForm } from './DrawForm'
import { DrawLine } from './DrawLine'
import { dayLabel, muted, type OtherSlot } from './reservations'

export type PanelTab = 'first' | 'day'

type BookingPanelProps = {
  team: boolean
  tab: PanelTab
  onTab: (tab: PanelTab) => void
  /** What waits for the team, or the bookings of the resident. */
  first: Reservation[]
  day: string
  today: string
  ofDay: Reservation[]
  /** The days and shifts of the day chosen that other units hold, for a resident. */
  othersOfDay: OtherSlot[]
  drawsOfDay: Draw[]
  /** The areas a draw can be marked for, and the one the screen shows. */
  areas: CommonArea[]
  areaId: string
  rowOf: (r: Reservation) => { who?: string; unit?: string; rivals?: number; draw?: Draw }
}

/**
 * The bookings beside the calendar: first what waits for the team (or, for a resident, their own bookings), then the
 * day chosen on the calendar. The list scrolls inside the card, so a long queue does not push the calendar away.
 */
export function BookingPanel({ team, tab, onTab, first, day, today, ofDay, othersOfDay, drawsOfDay, areas, areaId, rowOf }: BookingPanelProps): ReactElement {
  const { t } = useTranslation()
  const dayName = dayLabel(day)
  const rows = (list: Reservation[]) => (
    <List dividers>
      {list.map((r) => <ListItem key={r.id}><BookingRow reservation={r} team={team} {...rowOf(r)} /></ListItem>)}
    </List>
  )

  const firstContent = first.length === 0
    ? <EmptyState>{team ? t('No booking is waiting.') : t('You have no booking ahead.')}</EmptyState>
    : rows(first)

  const dayContent = (
    <Stack spacing={1.5}>
      {drawsOfDay.map((d) => team
        ? <DrawLine key={d.id} draw={d} />
        : <Typography key={d.id} variant="body2" sx={{ fontWeight: 600 }}>{t('Day given by a draw: {{title}}, {{area}}', { title: d.title, area: d.areaName })}</Typography>)}
      {ofDay.length === 0 && othersOfDay.length === 0 && drawsOfDay.length === 0 && (
        <EmptyState>{day < today ? t('Nothing kept for this day.') : t('Free day: no booking and no request.')}</EmptyState>
      )}
      {ofDay.length > 0 && rows(ofDay)}
      {othersOfDay.length > 0 && (
        <List dividers aria-label={t('Other units')}>
          {othersOfDay.map((s) => (
            <ListItem key={`${s.areaId}|${s.shift}`}>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 1.5, rowGap: 0.5 }}>
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 600 }}>{s.areaName}</Typography>
                  <Typography variant="body2" sx={muted}>{s.shift || t('Whole day')} · {t('another unit')}</Typography>
                </Box>
                <StatusTag tone="off">{s.waiting ? t('Request under review') : t('Taken')}</StatusTag>
              </Box>
            </ListItem>
          ))}
        </List>
      )}
      {team && day >= today && areas.length > 0 && <DrawForm key={`${day}-${areaId}`} areas={areas} areaId={areaId} day={day} />}
    </Stack>
  )

  return (
    <Card>
      <Tabs label={t('Bookings')} value={tab} onChange={(value) => onTab(value as PanelTab)} items={[
        team
          ? { value: 'first', label: t('To approve'), count: { value: first.length, tone: 'wait', label: t('{{count}} waiting', { count: first.length }) }, content: <Scroll>{firstContent}</Scroll> }
          : { value: 'first', label: `${t('My bookings')} (${first.length})`, content: <Scroll>{firstContent}</Scroll> },
        { value: 'day', label: `${dayName.charAt(0).toUpperCase()}${dayName.slice(1)} (${ofDay.length + othersOfDay.length})`, content: <Scroll label={t('Day chosen')}>{dayContent}</Scroll> },
      ]} />
    </Card>
  )
}

/** The list under the tabs, which scrolls by itself past a few bookings. */
function Scroll({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <Box component="section" aria-label={label} sx={{ pt: 2, maxHeight: { xs: 360, lg: 560 }, overflowY: 'auto', overscrollBehavior: 'contain' }}>
      {children}
    </Box>
  )
}
