import { type ReactElement, useState } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { useDecideReservation, useMembers } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { Draw, Reservation } from '../../../api/types'
import { Button } from '../../design-system/button/Button'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { StatusTag } from '../../design-system/status-tag/StatusTag'
import { Input } from '../../design-system/input/Input'
import { fullDate } from '../../../lib/dates'
import { smallHeading, muted, actions } from './reservations'

const tone = { Confirmed: 'good', Pending: 'wait', Refused: 'bad', Cancelled: 'off' } as const

function statusLabel(t: (key: string) => string, status: Reservation['status']) {
  return { Pending: t('Waiting for approval'), Confirmed: t('Confirmed'), Refused: t('Not approved'), Cancelled: t('Cancelled') }[status]
}

type LineProps = {
  reservation: Reservation
  team?: boolean
  rivals?: number
  draw?: Draw
}

/** One booking: the area, the day and shift, how it stands and what can be done about it. */
export function Line({ reservation: r, team = false, rivals = 0, draw }: LineProps): ReactElement | null {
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
