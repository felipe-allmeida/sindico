import { useState, type ReactElement } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import type { Theme } from '@mui/material/styles'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useCompleteObligation } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { Obligation } from '../../../api/types'
import { Button } from '../../design-system/button/Button'
import { Column } from '../../design-system/column/Column'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { Row } from '../../design-system/row/Row'
import { Segmented } from '../../design-system/segmented/Segmented'
import { FileField } from '../files/FileField'
import { fullDate, todayISO } from '../../../lib/dates'
import { lastCompany, minusDays, nextDueDate } from '../../../lib/deadlines'
import { recordSchema, type RecordForm as RecordValues } from '../../../lib/schemas'

type RecordFormProps = {
  obligation: Obligation
  /** Called once the record is saved. */
  onDone: () => void
  /** Leaves the form without saving, where the form was opened by a button. */
  onCancel?: () => void
}

type Day = 'today' | 'yesterday' | 'other'

/**
 * Records that a deadline was done: the day, who did the service, a note and the report. Before saving it says the
 * next due date, or that a deadline done once is closed, and the button says whether the record goes with the report.
 * @remarks On a wide screen the day is Today, Yesterday or Another day; on a phone it is the date picker, already on
 * today. The company starts with the one of the last record. Without the report the record is saved all the same.
 */
export function RecordForm({ obligation, onDone, onCancel }: RecordFormProps): ReactElement {
  const { t } = useTranslation()
  const wide = useMediaQuery((theme: Theme) => theme.breakpoints.up('md'), { noSsr: true })
  const complete = useCompleteObligation()
  const today = todayISO()
  const [day, setDay] = useState<Day>('today')
  const [file, setFile] = useState<File | null>(null)
  const form = useForm<RecordValues>({ resolver: zodResolver(recordSchema), defaultValues: { doneOn: today, company: lastCompany(obligation), note: '' } })
  const errors = form.formState.errors
  const doneOn = useWatch({ control: form.control, name: 'doneOn' })
  const next = nextDueDate(obligation.recurrenceMonths, doneOn)
  const id = obligation.id

  function pick(value: Day) {
    setDay(value)
    if (value !== 'other') form.setValue('doneOn', value === 'today' ? today : minusDays(today, 1), { shouldValidate: true })
  }

  const submit = form.handleSubmit(async (values) => {
    const proof = file ? { file, title: `${obligation.title} (${fullDate(values.doneOn)})`.slice(0, 120) } : null
    const ok = await complete.mutateAsync({ id, ...values, proof }).then(() => true, () => false)
    if (ok) onDone()
  })

  const date = (
    <Field label={wide ? t('Day it was done') : t('When was it done?')} htmlFor={`record-on-${id}`} error={errors.doneOn?.message}>
      <Input id={`record-on-${id}`} type="date" max={today} aria-invalid={!!errors.doneOn} {...form.register('doneOn')} />
    </Field>
  )

  return (
    <Box component="form" onSubmit={submit} noValidate aria-label={t('Record: {{title}}', { title: obligation.title })}>
      <Row spacing={2}>
        <Column md={6}>
          <Stack sx={{ gap: 1.5 }}>
            {wide ? (
              <Stack sx={{ gap: 1 }}>
                <Typography id={`record-day-${id}`} variant="body2" sx={{ fontWeight: 600, color: 'text.secondary' }}>{t('When was it done?')}</Typography>
                <Segmented label={t('When was it done?')} value={day} onChange={pick}
                  options={[{ value: 'today', label: t('Today') }, { value: 'yesterday', label: t('Yesterday') }, { value: 'other', label: t('Another day') }]} />
                {day === 'other' && date}
              </Stack>
            ) : date}
            <Field label={t('Company')} htmlFor={`record-company-${id}`} error={errors.company?.message}>
              <Input id={`record-company-${id}`} placeholder={t('Who did the service')} aria-invalid={!!errors.company} {...form.register('company')} />
            </Field>
            <Field label={t('Note (optional)')} htmlFor={`record-note-${id}`} error={errors.note?.message}>
              <Input id={`record-note-${id}`} aria-invalid={!!errors.note} {...form.register('note')} />
            </Field>
          </Stack>
        </Column>
        <Column md={6}>
          <Stack sx={{ gap: 1.5 }}>
            <Field label={t('Report (optional)')} htmlFor={`record-file-${id}`}
              hint={t('PDF or photo, up to 10 MB. It is also saved in Documents, under permits and reports.')}>
              <FileField id={`record-file-${id}`} onChange={setFile} />
            </Field>
            <Typography variant="body2" role="status" sx={{ borderRadius: 1.5, bgcolor: 'primary.soft', px: 1.5, py: 1 }}>
              {obligation.recurrenceMonths === 0
                ? t('It happens only once: when saved, it goes to Closed.')
                : <>{t('Next due date:')} <Box component="b" sx={{ fontVariantNumeric: 'tabular-nums' }}>{next ? fullDate(next) : '—'}</Box></>}
            </Typography>
            {complete.isError && <ErrorNote>{errorMessage(complete.error)}</ErrorNote>}
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              <Button variant="contained" type="submit" fullWidth={!wide} disabled={complete.isPending}>
                {complete.isPending ? t('Sending…') : file ? t('Record with the report') : t('Record without the report')}
              </Button>
              {onCancel && <Button variant="outlined" color="inherit" fullWidth={!wide} onClick={onCancel}>{t('Cancel')}</Button>}
            </Box>
          </Stack>
        </Column>
      </Row>
    </Box>
  )
}
