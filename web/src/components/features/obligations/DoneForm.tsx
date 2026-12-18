import { Row } from '../../design-system/row/Row'
import { Column } from '../../design-system/column/Column'
import { type ReactElement, useState } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useCompleteObligation } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { Obligation } from '../../../api/types'
import { FileField } from '../files/FileField'
import { Button } from '../../design-system/button/Button'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { fullDate, todayISO } from '../../../lib/dates'
import { completionSchema, type CompletionForm } from '../../../lib/schemas'

type DoneFormProps = {
  /** Whether it records the last time an obligation still to be dated was done, rather than a renewal. */
  last?: boolean
  obligation: Obligation
  onClose: () => void
}

export function DoneForm({ obligation, onClose, last = false }: DoneFormProps): ReactElement | null {
  const { t } = useTranslation()
  const complete = useCompleteObligation()
  const [file, setFile] = useState<File | null>(null)
  const form = useForm<CompletionForm>({ resolver: zodResolver(completionSchema), defaultValues: { doneOn: todayISO(), note: '' } })
  const errors = form.formState.errors
  const id = obligation.id

  const submit = form.handleSubmit(async ({ doneOn, note }) => {
    const proof = file ? { file, title: `${obligation.title} (${fullDate(doneOn)})`.slice(0, 120) } : null
    const ok = await complete.mutateAsync({ id, doneOn, note, proof }).then(() => true, () => false)
    if (ok) onClose()
  })

  return (
    <Stack component="form" onSubmit={submit} noValidate sx={{ gap: 1.5, borderRadius: 1, border: 1, borderColor: 'divider', p: 1.5 }}>
      <Row spacing={1.5}>
        <Column sm={4}>
          <Field label={last ? t('When it was last done') : t('Done on')} htmlFor={`done-on-${id}`} error={errors.doneOn?.message}>
            <Input id={`done-on-${id}`} type="date" max={todayISO()} aria-invalid={!!errors.doneOn} {...form.register('doneOn')} />
          </Field>
        </Column>
        <Column sm={8}>
          <Field label={t('Note (optional)')} htmlFor={`done-note-${id}`} error={errors.note?.message}>
            <Input id={`done-note-${id}`} aria-invalid={!!errors.note} {...form.register('note')} />
          </Field>
        </Column>
      </Row>
      <Field label={t('Proof (optional)')} htmlFor={`done-file-${id}`}
        hint={t('PDF or photo, up to 10 MB. It is also saved in Documents, under permits and reports.')}>
        <FileField id={`done-file-${id}`} onChange={setFile} />
      </Field>
      <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>
        {obligation.recurrenceMonths > 0
          ? t('The next due date is counted from the day it was done.')
          : t('This obligation happens once, so it will be closed.')}
      </Typography>
      {complete.isError && <ErrorNote>{errorMessage(complete.error)}</ErrorNote>}
      <Box sx={{ display: 'flex', gap: 1 }}>
        <Button variant="contained" type="submit" fullWidth={false} disabled={complete.isPending}>{complete.isPending ? t('Sending…') : last ? t('Save') : obligation.recurrenceMonths > 0 ? t('Confirm renewal') : t('Mark as done')}</Button>
        <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
      </Box>
    </Stack>
  )
}
