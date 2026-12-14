import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useCancelObligation } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { Obligation } from '../../../api/types'
import { Button } from '../../design-system/button/Button'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { reasonSchema, type ReasonForm } from '../../../lib/schemas'

type CancelFormProps = {
  obligation: Obligation
  onClose: () => void
}

export function CancelForm({ obligation, onClose }: CancelFormProps): ReactElement {
  const { t } = useTranslation()
  const cancel = useCancelObligation()
  const form = useForm<ReasonForm>({ resolver: zodResolver(reasonSchema), defaultValues: { reason: '' } })
  const error = form.formState.errors.reason?.message
  const id = `cancel-${obligation.id}`

  const submit = form.handleSubmit(async ({ reason }) => {
    const ok = await cancel.mutateAsync({ id: obligation.id, reason }).then(() => true, () => false)
    if (ok) onClose()
  })

  return (
    <Stack component="form" onSubmit={submit} noValidate sx={{ gap: 1, borderRadius: 1, border: 1, borderColor: 'divider', p: 1.5 }}>
      <Field label={t('Why this obligation no longer applies')} htmlFor={id} error={error}
        hint={t('It moves to the closed list with this reason.')}>
        <Input id={id} aria-invalid={!!error} {...form.register('reason')} />
      </Field>
      {cancel.isError && <ErrorNote>{errorMessage(cancel.error)}</ErrorNote>}
      <Box sx={{ display: 'flex', gap: 1 }}>
        <Button type="submit" fullWidth={false} variant="outlined" color="error" disabled={cancel.isPending}>{t('Close obligation')}</Button>
        <Button variant="outlined" color="inherit" onClick={onClose}>{t('Keep it')}</Button>
      </Box>
    </Stack>
  )
}
