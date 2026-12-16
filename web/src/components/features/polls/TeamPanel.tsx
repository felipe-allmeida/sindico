import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useChangePollLastDay, useClosePoll } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { Poll } from '../../../api/types'
import { todayISO } from '../../../lib/dates'
import { lastDaySchema, type LastDayForm } from '../../../lib/schemas'
import { Button } from '../../design-system/button/Button'
import { Confirm } from '../../design-system/confirm/Confirm'
import { Done, useDone } from '../../design-system/done/Done'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { addDays, maxDays, turnoutLabel } from './polls'
import { Turnout } from './Turnout'

type TeamPanelProps = {
  poll: Poll
}

/** What the team does with a poll: follows who voted, moves the last day and closes it early. */
export function TeamPanel({ poll }: TeamPanelProps): ReactElement {
  const { t } = useTranslation()
  const close = useClosePoll()
  const [showing, setShowing] = useState(false)
  const [changing, setChanging] = useState(false)
  const [done, setDone] = useDone()

  return (
    <Stack component="section" aria-label={t('Management of the poll')} sx={{ gap: 1.5, borderTop: 1, borderColor: 'divider', pt: 2 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>{turnoutLabel(poll)}</Typography>
        <Button variant="text" aria-pressed={showing} onClick={() => setShowing(!showing)}>{showing ? t('Hide who voted') : t('See who voted')}</Button>
      </Box>
      {showing && <Turnout poll={poll} />}

      {poll.isOpen && changing && (
        <LastDayEditor poll={poll} onClose={(changed) => { setChanging(false); if (changed) setDone(t('Last day changed.')) }} />
      )}
      {poll.isOpen && !changing && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
          <Button variant="outlined" color="inherit" onClick={() => setChanging(true)}>{t('Change last day')}</Button>
          {done && <Done>{done}</Done>}
          <Confirm as="danger" label={t('Close poll')} sx={{ ml: { sm: 'auto' } }}
            question={t('Voting stops now and the final result is shown to the whole building.')}
            yes={t('Close now')} pending={close.isPending} onConfirm={() => close.mutate(poll.id)} />
        </Box>
      )}
      {close.isError && <ErrorNote>{errorMessage(close.error)}</ErrorNote>}
    </Stack>
  )
}

type LastDayEditorProps = {
  poll: Poll
  /** Called with whether the last day was changed. */
  onClose: (changed: boolean) => void
}

function LastDayEditor({ poll, onClose }: LastDayEditorProps): ReactElement {
  const { t } = useTranslation()
  const change = useChangePollLastDay()
  const form = useForm<LastDayForm>({ resolver: zodResolver(lastDaySchema), defaultValues: { lastDay: poll.lastDay } })
  const error = form.formState.errors.lastDay?.message
  const today = todayISO()
  const id = `poll-last-day-${poll.id}`

  const submit = form.handleSubmit(async ({ lastDay }) => {
    const ok = await change.mutateAsync({ id: poll.id, lastDay }).then(() => true, () => false)
    if (ok) onClose(true)
  })

  return (
    <Stack component="form" onSubmit={submit} noValidate sx={{ gap: 1.5 }}>
      <Field label={t('Last day')} htmlFor={id} error={error} hint={t('The poll closes at 20:00 of this day.')}>
        <Input id={id} type="date" min={addDays(today, 1)} max={addDays(today, maxDays)} aria-invalid={!!error} {...form.register('lastDay')} />
      </Field>
      {change.isError && <ErrorNote>{errorMessage(change.error)}</ErrorNote>}
      <Box sx={{ display: 'flex', gap: 1 }}>
        <Button variant="contained" type="submit" fullWidth={false} disabled={change.isPending}>{t('Save last day')}</Button>
        <Button variant="outlined" color="inherit" onClick={() => onClose(false)}>{t('Cancel')}</Button>
      </Box>
    </Stack>
  )
}
