import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useCreateProcurement } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { Textarea } from '../../design-system/textarea/Textarea'
import { newProcurementSchema, type NewProcurementForm } from '../../../lib/schemas'

type NewProcurementProps = {
  onClose: () => void
}

export function NewProcurement({ onClose }: NewProcurementProps): ReactElement {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const create = useCreateProcurement()
  const form = useForm<NewProcurementForm>({ resolver: zodResolver(newProcurementSchema), defaultValues: { title: '', description: '' } })
  const errors = form.formState.errors

  const submit = form.handleSubmit(async (values) => {
    const created = await create.mutateAsync(values).catch(() => null)
    if (created) navigate(`/procurements/${created.id}`)
  })

  return (
    <Card title={t('New hiring')}>
      <Box component="form" onSubmit={submit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Field label={t('What is being hired or bought')} htmlFor="procurement-title" error={errors.title?.message}>
          <Input id="procurement-title" aria-invalid={!!errors.title} {...form.register('title')} />
        </Field>
        <Field label={t('Details (optional)')} htmlFor="procurement-description" error={errors.description?.message}>
          <Textarea id="procurement-description" rows={3} aria-invalid={!!errors.description} {...form.register('description')} />
        </Field>
        {create.isError && <ErrorNote>{errorMessage(create.error)}</ErrorNote>}
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="contained" type="submit" fullWidth={false} disabled={create.isPending}>{t('Create hiring')}</Button>
          <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
        </Box>
      </Box>
    </Card>
  )
}
