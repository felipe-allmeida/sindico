import { Row } from '../../design-system/row/Row'
import { Column } from '../../design-system/column/Column'
import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useCorrectObligation, useCreateObligation } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { Obligation, ObligationCategory } from '../../../api/types'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { Select } from '../../design-system/select/Select'
import { Textarea } from '../../design-system/textarea/Textarea'
import { obligationCategories, obligationCategoryLabel, recurrenceLabel, recurrences } from '../../../lib/labels'
import { newObligationSchema, type NewObligationForm } from '../../../lib/schemas'

type NewObligationProps = {
  /** The deadline being corrected; left out, the form adds a new one. */
  correcting?: Obligation
  onClose: () => void
}

/**
 * What the team writes about a deadline: the form that adds one and, given a deadline, the one that corrects it.
 * @remarks A correction changes the title, the category, the due date, the repetition, the days of notice and the
 * notes, checked as when the deadline is added. What was recorded each time it was done is not part of the form.
 */
export function NewObligation({ correcting, onClose }: NewObligationProps): ReactElement {
  const { t } = useTranslation()
  const create = useCreateObligation()
  const correct = useCorrectObligation()
  const saving = correcting ? correct : create
  const form = useForm<NewObligationForm>({
    resolver: zodResolver(newObligationSchema),
    defaultValues: correcting
      ? { title: correcting.title, category: correcting.category, dueDate: correcting.dueDate ?? '', recurrenceMonths: String(correcting.recurrenceMonths), leadDays: String(correcting.leadDays), notes: correcting.notes }
      : { title: '', category: 'Inspection', dueDate: '', recurrenceMonths: '12', leadDays: '30', notes: '' },
  })
  const errors = form.formState.errors

  const submit = form.handleSubmit(async (values) => {
    const terms = {
      title: values.title, category: values.category as ObligationCategory, dueDate: values.dueDate,
      recurrenceMonths: Number(values.recurrenceMonths), notes: values.notes, leadDays: Number(values.leadDays),
    }
    const sent = correcting ? correct.mutateAsync({ id: correcting.id, ...terms }) : create.mutateAsync(terms)
    if (await sent.then(() => true, () => false)) onClose()
  })

  return (
    <Card title={correcting ? t('Correct the deadline') : t('Add obligation')}>
      <Stack component="form" onSubmit={submit} noValidate sx={{ gap: 2 }}>
        <Field label={t('What must be done')} htmlFor="obligation-title" error={errors.title?.message}
          hint={t('For example: elevator report, fire department permit, building insurance.')}>
          <Input id="obligation-title" aria-invalid={!!errors.title} {...form.register('title')} />
        </Field>
        <Row spacing={2}>
          <Column sm={4}>
            <Controller control={form.control} name="category" render={({ field }) => (
              <Select id="obligation-category" label={t('Category')} name={field.name} value={String(field.value)} onChange={field.onChange} onBlur={field.onBlur} inputRef={field.ref}
                options={obligationCategories.map((c) => ({ value: c, label: obligationCategoryLabel(c) }))} />
            )} />
          </Column>
          <Column sm={4}>
            <Field label={t('Due date')} htmlFor="obligation-due" error={errors.dueDate?.message}>
              <Input id="obligation-due" type="date" aria-invalid={!!errors.dueDate} {...form.register('dueDate')} />
            </Field>
          </Column>
          <Column sm={4}>
            <Controller control={form.control} name="recurrenceMonths" render={({ field }) => (
              <Select id="obligation-recurrence" label={t('Repeats')} name={field.name} value={String(field.value)} onChange={field.onChange} onBlur={field.onBlur} inputRef={field.ref}
                options={recurrences.map((m) => ({ value: String(m), label: recurrenceLabel(m) }))} />
            )} />
          </Column>
        </Row>
        <Row spacing={2}>
          <Column sm={4}>
            <Field label={t('Notify how many days before')} htmlFor="obligation-lead" error={errors.leadDays?.message}
              hint={t('The deadline turns due soon and the team gets an e-mail on that day.')}>
              <Input id="obligation-lead" type="number" min={0} max={180} inputMode="numeric" aria-invalid={!!errors.leadDays} {...form.register('leadDays')} />
            </Field>
          </Column>
        </Row>
        <Field label={t('Notes (optional)')} htmlFor="obligation-notes" error={errors.notes?.message}>
          <Textarea id="obligation-notes" rows={2} aria-invalid={!!errors.notes} {...form.register('notes')} />
        </Field>
        {correcting && (
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {t('The history does not change: what was recorded stays on time or after the due date as it was. The e-mail notice follows the new date.')}
          </Typography>
        )}
        {saving.isError && <ErrorNote>{errorMessage(saving.error)}</ErrorNote>}
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="contained" type="submit" fullWidth={false} disabled={saving.isPending}>{correcting ? t('Save the correction') : t('Save obligation')}</Button>
          <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
        </Box>
      </Stack>
    </Card>
  )
}
