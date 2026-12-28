import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { useDecideReservation } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { Draw, Reservation } from '../../../api/types'
import { Button } from '../../design-system/button/Button'
import { Confirm } from '../../design-system/confirm/Confirm'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { StatusTag } from '../../design-system/status-tag/StatusTag'
import { fullDate } from '../../../lib/dates'
import { dayLabel, hoursOf, isOpen, muted } from './reservations'
import { ReasonAsk } from './ReasonAsk'

const tone = { Confirmed: 'good', Pending: 'wait', Refused: 'bad', Cancelled: 'off' } as const

type BookingRowProps = {
  reservation: Reservation
  /** Whether who looks decides on bookings; only then the name and the unit of who asked are shown. */
  team?: boolean
  who?: string
  unit?: string
  rivals?: number
  draw?: Draw
}

/**
 * One booking in one line: the area and the day, the time and who asked, and on the right how it stands or what the
 * team can do about it. The notes go under it, so the line keeps no empty space.
 */
export function BookingRow({ reservation: r, team = false, who, unit, rivals = 0, draw }: BookingRowProps): ReactElement {
  const { t } = useTranslation()
  const decide = useDecideReservation()
  const name = `${r.areaName}, ${fullDate(r.date)}`
  const statusLabel = { Pending: t('Waiting for approval'), Confirmed: t('Confirmed'), Refused: t('Not approved'), Cancelled: t('Cancelled') }[r.status]
  const deciding = team && r.status === 'Pending'
  const detail = [hoursOf(r), team ? unit : null, team ? (who ?? t('Person of the building')) : null].filter(Boolean).join(' · ')

  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1.5, rowGap: 1 }}>
      <Box sx={{ flex: '1 1 220px', minWidth: 0 }}>
        <Typography component="h3" sx={{ fontWeight: 600, '&::first-letter': { textTransform: 'uppercase' } }}>{r.areaName} · {dayLabel(r.date)}</Typography>
        <Typography variant="body2" sx={muted}>{detail}</Typography>
        {r.note && <Typography variant="body2" sx={{ ...muted, whiteSpace: 'pre-line' }}>{r.note}</Typography>}
        {r.answer && <Typography variant="body2">{t('Reason: {{reason}}', { reason: r.answer })}</Typography>}
        {r.cause === 'OtherConfirmed' && <Typography variant="body2">{t('Another booking was confirmed for it.')}</Typography>}
        {r.cause === 'AreaRemoved' && <Typography variant="body2">{t('The area was removed.')}</Typography>}
        {r.cause === 'AreaClosed' && <Typography variant="body2">{t('The area was closed on that day.')}</Typography>}
        {r.cause === 'PersonLeft' && <Typography variant="body2">{t('Cancelled because who booked left the building.')}</Typography>}
        {r.cause === 'NotDrawn' && <Typography variant="body2">{t('The day went to a draw and this request was not drawn.')}</Typography>}
        {draw && <Typography variant="body2" sx={{ fontWeight: 600 }}>{t('Waits for the draw: {{title}}', { title: draw.title })}</Typography>}
        {team && !draw && rivals > 0 && (
          <Typography variant="body2" sx={{ fontWeight: 600, color: 'warning.dark' }}>{t('{{count}} more requests for the same slot. Confirming one refuses the others.', { count: rivals })}</Typography>
        )}
      </Box>

      {!deciding && <StatusTag tone={tone[r.status]}>{statusLabel}</StatusTag>}
      {deciding && (
        // Refuse and Approve stay side by side on the right; while the reason is asked, it takes the whole line alone.
        <Box sx={{ display: 'flex', gap: 1, ml: 'auto', flex: 'none', '&:has([role="group"])': { flex: '1 1 100%', '& > button': { display: 'none' } } }}>
          <ReasonAsk label={t('Refuse')} name={t('Refuse {{name}}', { name })} yes={t('Refuse booking')} pending={decide.isPending}
            onConfirm={(reason) => decide.mutate({ id: r.id, action: 'refuse', reason })} />
          {!draw && (
            <Button variant="contained" disabled={decide.isPending} aria-label={t('Approve {{name}}', { name })}
              onClick={() => decide.mutate({ id: r.id, action: 'confirm' })}>{t('Approve')}</Button>
          )}
        </Box>
      )}
      {isOpen(r) && r.mine && (
        <Confirm as="ghost" label={t('Cancel')} name={t('Cancel {{name}}', { name })} yes={t('Yes, cancel')} pending={decide.isPending}
          question={t('The day is freed for other units.')} onConfirm={() => decide.mutate({ id: r.id, action: 'cancel' })} />
      )}
      {team && !r.mine && r.status === 'Confirmed' && (
        <ReasonAsk label={t('Cancel')} name={t('Cancel {{name}}', { name })} yes={t('Cancel booking')} pending={decide.isPending}
          onConfirm={(reason) => decide.mutate({ id: r.id, action: 'cancel', reason })} />
      )}
      {decide.isError && <Box sx={{ flex: '1 1 100%' }}><ErrorNote>{errorMessage(decide.error)}</ErrorNote></Box>}
    </Box>
  )
}
