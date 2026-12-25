import { Row } from '../../design-system/row/Row'
import { Column } from '../../design-system/column/Column'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import type { ReactElement } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { categories, categoryLabel } from '../../../lib/labels'
import { newTicketSchema, type NewTicketForm } from '../../../lib/schemas'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { Select } from '../../design-system/select/Select'
import { Textarea } from '../../design-system/textarea/Textarea'

export type NewTicketProps = {
  /** Sends the request. The screen decides where to go once the API has it. */
  onSubmit: (values: NewTicketForm) => Promise<void>
  onClose: () => void
  /** While the request is being sent. */
  pending: boolean
  /** Why the API refused the request, in words for the person. */
  error?: string
}

/** The fields of a new request and their checks. */
export function NewTicket({ onSubmit, onClose, pending, error }: NewTicketProps): ReactElement {
  const { t } = useTranslation()
  const form = useForm<NewTicketForm>({ resolver: zodResolver(newTicketSchema), defaultValues: { subject: '', category: 'Maintenance', body: '' } })
  const errors = form.formState.errors

  return (
    <Card title={t('Open request')}>
      <Box component="form" onSubmit={form.handleSubmit(onSubmit)} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Row autoColumns={{ minWidth: 360 }} alignItems="flex-start">
          <Column><Stack spacing={2}>
                <Field label={t('Subject')} htmlFor="subject" error={errors.subject?.message}>
                  <Input id="subject" aria-invalid={!!errors.subject} {...form.register('subject')} />
                </Field>
                <Controller control={form.control} name="category" render={({ field }) => (
                  <Select id="category" label={t('Category')} name={field.name} value={String(field.value)} onChange={field.onChange} onBlur={field.onBlur} inputRef={field.ref}
                    options={categories.map((c) => ({ value: c, label: categoryLabel(c) }))} />
                )} />
          </Stack></Column>
          <Column><Stack spacing={2}>
            <Field label={t('What happened')} htmlFor="body" error={errors.body?.message}
              hint={t('For an emergency, such as a gas leak or a stuck elevator, call the emergency phone instead.')}>
              <Textarea id="body" rows={4} aria-invalid={!!errors.body} {...form.register('body')} />
            </Field>
          </Stack></Column>
        </Row>
        {error && <ErrorNote>{error}</ErrorNote>}
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="contained" type="submit" fullWidth={false} disabled={pending}>{t('Send request')}</Button>
          <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
        </Box>
      </Box>
    </Card>
  )
}
