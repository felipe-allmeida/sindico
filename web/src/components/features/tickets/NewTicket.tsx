import Box from '@mui/material/Box'
import type { ReactElement } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { categories, categoryLabel } from '../../../lib/labels'
import { newTicketSchema, type NewTicketForm } from '../../../lib/schemas'
import { Button } from '../../base/Button'
import { Card } from '../../base/Card'
import { ErrorNote } from '../../base/ErrorNote'
import { Field } from '../../base/Field'
import { Input } from '../../base/Input'
import { Select } from '../../base/Select'
import { Textarea } from '../../base/Textarea'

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
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { sm: 'minmax(0, 1fr) 220px' } }}>
          <Field label={t('Subject')} htmlFor="subject" error={errors.subject?.message}>
            <Input id="subject" aria-invalid={!!errors.subject} {...form.register('subject')} />
          </Field>
          <Field label={t('Category')} htmlFor="category">
            <Select id="category" {...form.register('category')}>
              {categories.map((c) => <option key={c} value={c}>{categoryLabel(c)}</option>)}
            </Select>
          </Field>
        </Box>
        <Field label={t('What happened')} htmlFor="body" error={errors.body?.message}
          hint={t('For an emergency, such as a gas leak or a stuck elevator, call the emergency phone instead.')}>
          <Textarea id="body" rows={4} aria-invalid={!!errors.body} {...form.register('body')} />
        </Field>
        {error && <ErrorNote>{error}</ErrorNote>}
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button type="submit" disabled={pending}>{t('Send request')}</Button>
          <Button variant="ghost" onClick={onClose}>{t('Cancel')}</Button>
        </Box>
      </Box>
    </Card>
  )
}
