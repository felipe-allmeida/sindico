import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useVoidVisit } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { Visit } from '../../../api/types'
import { Button } from '../../design-system/button/Button'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { reasonSchema, type ReasonForm } from '../../../lib/schemas'
import { innerForm, actions } from './visits'

type VoidFormProps = {
  visit: Visit
  onClose: () => void
}

export function VoidForm({ visit, onClose }: VoidFormProps): ReactElement {
  const { t } = useTranslation()
  const cancel = useVoidVisit()
  const form = useForm<ReasonForm>({ resolver: zodResolver(reasonSchema), defaultValues: { reason: '' } })
  const error = form.formState.errors.reason?.message
  const id = `void-${visit.id}`

  const submit = form.handleSubmit(async ({ reason }) => {
    const ok = await cancel.mutateAsync({ id: visit.id, reason }).then(() => true, () => false)
    if (ok) onClose()
  })

  return (
    <Box component="form" onSubmit={submit} noValidate sx={[innerForm, { gap: 1 }]}>
      <Field label={t('Why this visit is being cancelled')} htmlFor={id} error={error}
        hint={t('It stays in the list with this reason and stops counting for the week.')}>
        <Input id={id} aria-invalid={!!error} {...form.register('reason')} />
      </Field>
      {cancel.isError && <ErrorNote>{errorMessage(cancel.error)}</ErrorNote>}
      <Box sx={actions}>
        <Button type="submit" fullWidth={false} variant="outlined" color="error" disabled={cancel.isPending}>{t('Cancel visit')}</Button>
        <Button variant="outlined" color="inherit" onClick={onClose}>{t('Keep it')}</Button>
      </Box>
    </Box>
  )
}
