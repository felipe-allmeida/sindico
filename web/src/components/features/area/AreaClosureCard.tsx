import { useState, type ReactElement } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { errorMessage } from '../../../api/client'
import { useCloseArea, useClosureBookings, useReopenArea } from '../../../api/queries'
import type { CommonArea } from '../../../api/types'
import { bookingDay } from '../../../lib/areas'
import { shortDate, todayISO } from '../../../lib/dates'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { muted } from '../areas/look'

type AreaClosureCardProps = {
  area: CommonArea
  /** Whether the form that closes the area is open. */
  open: boolean
  onOpen: (open: boolean) => void
}

/** The most letters of the reason of a closure, as the API takes it. */
const reasonMax = 80

/**
 * Closes the area for a while, for works, cleaning or maintenance, and reopens it before the last day.
 * @remarks The bookings on the days chosen are shown before anything is closed. With any, closing asks once more, since
 * they are cancelled and each person is told. When the bookings changed in between, the API refuses and the list is read again.
 */
export function AreaClosureCard({ area, open, onOpen }: AreaClosureCardProps): ReactElement {
  const { t } = useTranslation()
  const today = todayISO()
  const closure = area.closure ?? null
  const [reason, setReason] = useState(closure?.reason ?? '')
  const [firstDay, setFirstDay] = useState(closure?.firstDay ?? today)
  const [lastDay, setLastDay] = useState(closure?.lastDay ?? today)
  const [asking, setAsking] = useState(false)
  const valid = firstDay !== '' && lastDay !== '' && lastDay >= firstDay && lastDay >= today
  const bookings = useClosureBookings(area.id, firstDay, lastDay, open && valid)
  const close = useCloseArea()
  const reopen = useReopenArea()
  const affected = bookings.data ?? []

  function start() {
    setReason(closure?.reason ?? '')
    setFirstDay(closure?.firstDay ?? today)
    setLastDay(closure?.lastDay ?? today)
    setAsking(false)
    close.reset()
    onOpen(true)
  }

  function send() {
    close.mutate(
      { id: area.id, body: { reason: reason.trim(), firstDay, lastDay, bookings: affected.map((b) => b.id) } },
      { onSuccess: () => onOpen(false), onSettled: () => setAsking(false) },
    )
  }

  if (!open) {
    return (
      <Card>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1.5 }}>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="title" component="h3">{t('Close for a while')}</Typography>
            {!closure && <Typography variant="body2" sx={muted}>{t('For works, cleaning or maintenance. Nobody can book on those days.')}</Typography>}
          </Box>
          {!closure && <Button variant="outlined" fullWidth={false} onClick={start}>{t('Close')}</Button>}
        </Box>
        {closure && (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1.5, mt: 1.5, pt: 1.5, borderTop: 1, borderColor: 'divider' }}>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>{t('{{first}} to {{last}}', { first: shortDate(closure.firstDay), last: shortDate(closure.lastDay) })}</Typography>
              <Typography variant="body2" sx={{ ...muted, overflowWrap: 'anywhere' }}>{closure.reason || t('No reason given')}</Typography>
            </Box>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              <Button variant="text" fullWidth={false} onClick={start}>{t('Change')}</Button>
              <Button variant="outlined" fullWidth={false} disabled={reopen.isPending} onClick={() => reopen.mutate(area.id)}>
                {closure.firstDay <= today ? t('Reopen today') : t('Call off')}
              </Button>
            </Box>
          </Box>
        )}
        {reopen.isError && <Box sx={{ mt: 1.5 }}><ErrorNote>{errorMessage(reopen.error)}</ErrorNote></Box>}
      </Card>
    )
  }

  const list = affected.map(bookingDay).join(', ')
  return (
    // Enter in a field here closes nothing and does not save the area, whose form is around this card.
    <Card>
      <Box onKeyDown={(event) => { if (event.key === 'Enter') event.preventDefault() }}>
      <Typography variant="title" component="h3" sx={{ mb: 1.5 }}>{closure ? t('Change the closure') : t('Close for a while')}</Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr)' }, gap: 1.5 }}>
        <Field label={t('Reason (optional)')} htmlFor="closure-reason">
          <Input id="closure-reason" maxLength={reasonMax} placeholder={t('Painting')} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        <Field label={t('First day')} htmlFor="closure-first">
          <Input id="closure-first" type="date" value={firstDay} onChange={(e) => { setFirstDay(e.target.value); setAsking(false) }} />
        </Field>
        <Field label={t('Last day')} htmlFor="closure-last">
          <Input id="closure-last" type="date" min={firstDay > today ? firstDay : today} value={lastDay} onChange={(e) => { setLastDay(e.target.value); setAsking(false) }} />
        </Field>
      </Box>
      <Typography role="status" variant="body2" sx={{ ...muted, mt: 1.5, overflowWrap: 'anywhere' }}>
        {!valid ? t('The last day is the first day or a later one, and not before today.')
          : bookings.isPending ? t('Loading…')
          : bookings.isError ? t('The bookings on those days could not be read. Try again.')
          : affected.length === 0 ? t('No booking on those days.')
          : t('{{count}} bookings on those days are cancelled, and the people are told: {{list}}.', { count: affected.length, list })}
      </Typography>
      {close.isError && <Box sx={{ mt: 1.5 }}><ErrorNote>{errorMessage(close.error)}</ErrorNote></Box>}
      {asking ? (
        <Box role="group" aria-label={t('Confirm')} sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5, mt: 1.5 }}>
          <Typography variant="body2" sx={{ flex: '1 1 220px' }}>{t('Close and cancel {{count}} bookings? This cannot be undone.', { count: affected.length })}</Typography>
          <Button variant="contained" fullWidth={false} disabled={close.isPending} onClick={send}>{close.isPending ? t('Sending…') : t('Close and tell')}</Button>
          <Button variant="outlined" color="inherit" fullWidth={false} onClick={() => setAsking(false)}>{t('Cancel')}</Button>
        </Box>
      ) : (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1.5 }}>
          <Button variant="contained" fullWidth={false} disabled={!valid || !bookings.isSuccess || close.isPending}
            onClick={() => (affected.length > 0 ? setAsking(true) : send())}>
            {close.isPending ? t('Sending…') : closure ? t('Save the closure') : t('Close the area')}
          </Button>
          <Button variant="outlined" color="inherit" fullWidth={false} onClick={() => onOpen(false)}>{t('Cancel')}</Button>
        </Box>
      )}
      </Box>
    </Card>
  )
}
