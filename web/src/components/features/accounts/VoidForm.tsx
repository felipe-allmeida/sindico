import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useVoidEntry } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { Entry } from '../../../api/types'
import { Button } from '../../design-system/button/Button'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { reasonSchema, type ReasonForm } from '../../../lib/schemas'

type VoidFormProps = {
  entry: Entry
  onClose: () => void
}

export function VoidForm({ entry, onClose }: VoidFormProps): ReactElement {
  const { t } = useTranslation()
  const cancel = useVoidEntry()
  const form = useForm<ReasonForm>({ resolver: zodResolver(reasonSchema), defaultValues: { reason: '' } })
  const error = form.formState.errors.reason?.message
  const id = `void-${entry.id}`

  const submit = form.handleSubmit(async ({ reason }) => {
    const ok = await cancel.mutateAsync({ id: entry.id, reason }).then(() => true, () => false)
    if (ok) onClose()
  })

  return (
    <Box component="form" onSubmit={submit} noValidate
      sx={{ ml: 8, display: 'flex', flexDirection: 'column', gap: 1, borderRadius: 1, border: 1, borderColor: 'divider', p: 1.5 }}>
      <Field label={t('Why this entry is being cancelled')} htmlFor={id} error={error}
        hint={t('The entry stays in the list, crossed out, with this reason.')}>
        <Input id={id} aria-invalid={!!error} {...form.register('reason')} />
      </Field>
      {cancel.isError && <ErrorNote>{errorMessage(cancel.error)}</ErrorNote>}
      <Box sx={{ display: 'flex', gap: 1 }}>
        <Button type="submit" fullWidth={false} variant="outlined" color="error" disabled={cancel.isPending}>{t('Cancel entry')}</Button>
        <Button variant="outlined" color="inherit" onClick={onClose}>{t('Keep entry')}</Button>
      </Box>
    </Box>
  )
}
