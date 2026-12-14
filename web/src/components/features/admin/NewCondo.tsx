import { Row } from '../../design-system/row/Row'
import { Column } from '../../design-system/column/Column'
import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useCreateCondo } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { newCondoSchema, type NewCondoForm } from '../../../lib/schemas'

type NewCondoProps = {
  onClose: () => void
  onDone: (name: string) => void
}

export function NewCondo({ onClose, onDone }: NewCondoProps): ReactElement {
  const { t } = useTranslation()
  const create = useCreateCondo()
  const form = useForm<NewCondoForm>({
    resolver: zodResolver(newCondoSchema),
    defaultValues: { condoName: '', managerName: '', managerEmail: '' },
  })
  const errors = form.formState.errors

  const submit = form.handleSubmit(async (values) => {
    const created = await create.mutateAsync(values).then(() => true, () => false)
    if (created) onDone(values.condoName)
  })

  return (
    <Card title={t('New building')}>
      <Box component="form" onSubmit={submit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Field label={t('Name of the building')} htmlFor="condo-name" error={errors.condoName?.message}>
          <Input id="condo-name" autoComplete="off" autoFocus aria-invalid={!!errors.condoName} {...form.register('condoName')} />
        </Field>
        <Row spacing={2}>
          <Column sm={6}>
            <Field label={t('Name of the manager')} htmlFor="manager-name" error={errors.managerName?.message}>
              <Input id="manager-name" autoComplete="off" aria-invalid={!!errors.managerName} {...form.register('managerName')} />
            </Field>
          </Column>
          <Column sm={6}>
            <Field label={t('E-mail of the manager')} htmlFor="manager-email" error={errors.managerEmail?.message}
              hint={t('If this e-mail already has an account, the same person becomes the manager here too.')}>
              <Input id="manager-email" type="email" autoComplete="off" aria-invalid={!!errors.managerEmail} {...form.register('managerEmail')} />
            </Field>
          </Column>
        </Row>
        {create.isError && <ErrorNote>{errorMessage(create.error)}</ErrorNote>}
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="contained" type="submit" fullWidth={false} disabled={create.isPending}>{t('Create building')}</Button>
          <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
        </Box>
      </Box>
    </Card>
  )
}
