import { Row } from '../../design-system/row/Row'
import { Column } from '../../design-system/column/Column'
import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useCreateObligation } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { ObligationCategory } from '../../../api/types'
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
  onClose: () => void
}

export function NewObligation({ onClose }: NewObligationProps): ReactElement {
  const { t } = useTranslation()
  const create = useCreateObligation()
  const form = useForm<NewObligationForm>({
    resolver: zodResolver(newObligationSchema),
    defaultValues: { title: '', category: 'Inspection', dueDate: '', recurrenceMonths: '12', leadDays: '30', notes: '' },
  })
  const errors = form.formState.errors

  const submit = form.handleSubmit(async (values) => {
    const ok = await create.mutateAsync({
      title: values.title, category: values.category as ObligationCategory, dueDate: values.dueDate,
      recurrenceMonths: Number(values.recurrenceMonths), notes: values.notes, leadDays: Number(values.leadDays),
    }).then(() => true, () => false)
    if (ok) onClose()
  })

  return (
    <Card title={t('Add obligation')}>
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
        {create.isError && <ErrorNote>{errorMessage(create.error)}</ErrorNote>}
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="contained" type="submit" fullWidth={false} disabled={create.isPending}>{t('Save obligation')}</Button>
          <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
        </Box>
      </Stack>
    </Card>
  )
}
