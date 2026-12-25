import { useState, type FormEvent, type ReactElement } from 'react'
import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import type { Theme } from '@mui/material/styles'
import { useTranslation } from 'react-i18next'
import { useCancelObligation, useCompleteObligation, useSetObligationDueDate } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { Obligation } from '../../../api/types'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { LinearProgress } from '../../design-system/linear-progress/LinearProgress'
import { Segmented } from '../../design-system/segmented/Segmented'
import { FileField } from '../files/FileField'
import { fullDate, relativeDay, todayISO } from '../../../lib/dates'
import { dateOutcome, type DateAnswer, type DateOutcome } from '../../../lib/deadlines'
import { recurrenceLabel, sourceLabel } from '../../../lib/labels'

type DatesFlowProps = {
  /** The deadlines without a date when the screen opened; the ones saved on the way stay in the count. */
  obligations: Obligation[]
  /** Called after the last deadline is saved or left for later. */
  onEnd: () => void
}

const reasonMaxLength = 500

/**
 * Dates the deadlines that have none, one on the screen at a time, with its place in the count at the top. For each
 * one the team says it was done before, it never was or it does not apply, and reads what saving does before saving.
 * @remarks Each deadline is saved by itself, with the action that already exists for its answer, so one that fails
 * keeps the ones before it saved: the screen stays on it and says which it is. An empty answer saves nothing and
 * goes on, and so does skipping. The report, asked only of a deadline done before, is optional.
 */
export function DatesFlow({ obligations, onEnd }: DatesFlowProps): ReactElement {
  const { t } = useTranslation()
  const wide = useMediaQuery((theme: Theme) => theme.breakpoints.up('md'), { noSsr: true })
  const complete = useCompleteObligation()
  const setDueDate = useSetObligationDueDate()
  const cancel = useCancelObligation()
  const [at, setAt] = useState(0)
  const [answer, setAnswer] = useState<DateAnswer>({ mode: 'done', value: '' })
  const [file, setFile] = useState<File | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const today = todayISO()
  const obligation = obligations[Math.min(at, obligations.length - 1)]!
  const last = at >= obligations.length - 1
  const outcome = dateOutcome(obligation.recurrenceMonths, answer, today)
  const tooLong = answer.mode === 'na' && answer.value.trim().length > reasonMaxLength
  const sending = complete.isPending || setDueDate.isPending || cancel.isPending
  const id = `dates-${obligation.id}`

  function go() {
    setFailure(null)
    setAnswer({ mode: 'done', value: '' })
    setFile(null)
    if (last) onEnd()
    else setAt(at + 1)
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    if (outcome.kind === 'blank') return go()
    if (outcome.kind === 'future' || tooLong) return
    const value = answer.value.trim()
    const proof = file ? { file, title: `${obligation.title} (${fullDate(value)})`.slice(0, 120) } : null
    const sent = answer.mode === 'na' ? cancel.mutateAsync({ id: obligation.id, reason: value })
      : answer.mode === 'never' ? setDueDate.mutateAsync({ id: obligation.id, dueDate: value })
        : complete.mutateAsync({ id: obligation.id, doneOn: value, note: '', proof })
    setFailure(null)
    const error = await sent.then(() => null, (reason: unknown) => errorMessage(reason))
    if (error === null) go()
    else setFailure(error)
  }

  const question = answer.mode === 'done' ? t('When was the last time?') : answer.mode === 'never' ? t('Do it by when?') : t('Why?')
  const invalid = outcome.kind === 'future' ? t('Choose a day up to today.') : tooLong ? t('The reason is too long.') : undefined

  return (
    <Card>
      <Stack component="form" onSubmit={save} noValidate aria-label={t('Dates of: {{title}}', { title: obligation.title })} sx={{ gap: 2, width: 1, maxWidth: 460, mx: 'auto' }}>
        <Stack sx={{ gap: 0.75 }}>
          <Typography variant="body2" sx={{ color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}>{t('{{at}} of {{count}}', { at: at + 1, count: obligations.length })}</Typography>
          <LinearProgress variant="determinate" value={((at + 1) / obligations.length) * 100} label={t('Deadlines seen')} />
        </Stack>
        <Box>
          <Typography component="h2" variant="heading" sx={{ overflowWrap: 'anywhere' }}>{obligation.title}</Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {[recurrenceLabel(obligation.recurrenceMonths), obligation.source && sourceLabel(obligation.source), obligation.basis].filter(Boolean).join(' · ')}
          </Typography>
        </Box>
        <Segmented label={t('Situation')} value={answer.mode} onChange={(mode) => { setFailure(null); setAnswer({ mode, value: '' }) }}
          options={[{ value: 'done', label: t('It was done before') }, { value: 'never', label: t('It was never done') }, { value: 'na', label: t('It does not apply') }]} />
        <Field label={question} htmlFor={id} error={invalid}>
          {answer.mode === 'na'
            ? <Input id={id} value={answer.value} aria-invalid={!!invalid} onChange={(event) => setAnswer({ mode: 'na', value: event.target.value })} />
            : <Input id={id} type="date" value={answer.value} aria-invalid={!!invalid} {...(answer.mode === 'done' ? { max: today } : {})}
                onChange={(event) => setAnswer({ mode: answer.mode, value: event.target.value })} />}
        </Field>
        <Box role="status" sx={{ borderRadius: 1.5, bgcolor: 'primary.soft', px: 1.5, py: 1 }}>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>{answer.mode === 'na' ? t('After saving') : t('Next due date')}</Typography>
          <Outcome outcome={outcome} closes={answer.mode === 'na'} today={today} />
        </Box>
        {answer.mode === 'done' && (
          <Stack sx={{ gap: 0.75, border: 1, borderStyle: 'dashed', borderColor: 'divider', borderRadius: 1.5, p: 1.5 }}>
            <Typography component="label" htmlFor={`${id}-file`} sx={{ fontWeight: 600 }}>{t('Do you have the report or certificate?')}</Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('PDF or photo. It is kept as the proof. It is optional.')}</Typography>
            <FileField key={obligation.id} id={`${id}-file`} onChange={setFile} />
          </Stack>
        )}
        {failure && <ErrorNote>{t('“{{title}}” was not saved: {{reason}} What was saved before stays saved.', { title: obligation.title, reason: failure })}</ErrorNote>}
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row-reverse' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' }, gap: 1.5 }}>
          <Button variant="contained" type="submit" fullWidth={!wide} disabled={sending}>
            {sending ? t('Sending…') : last ? t('Save and finish') : t('Save and go on')}
          </Button>
          <Link component="button" type="button" disabled={sending} onClick={go}
            sx={{ fontWeight: 600, color: 'primary.main', textUnderlineOffset: 4, py: 1, width: { xs: 1, md: 'auto' }, textAlign: { xs: 'center', md: 'left' } }}>
            {last ? t('Leave it for later') : t('Skip this deadline')}
          </Link>
        </Box>
      </Stack>
    </Card>
  )
}

function Outcome({ outcome, closes, today }: { outcome: DateOutcome; closes: boolean; today: string }): ReactElement {
  const { t } = useTranslation()
  if (closes || outcome.kind === 'closed') return <Typography>{t('It goes to Closed')}</Typography>
  if (outcome.kind === 'once') return <Typography>{t('Done, with no repetition: it goes to Closed')}</Typography>
  if (outcome.kind !== 'due') return <Typography aria-label={t('Not known yet')}>—</Typography>
  return (
    <Typography sx={{ color: outcome.past ? 'error.main' : 'text.primary' }}>
      <Box component="b" sx={{ fontVariantNumeric: 'tabular-nums' }}>{fullDate(outcome.date)}</Box>{' '}
      <Box component="span" sx={{ typography: 'body2' }}>{outcome.past ? t('It is already past due') : relativeDay(outcome.date, today)}</Box>
    </Typography>
  )
}
