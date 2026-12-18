import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useSetObligationDueDate } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { Obligation } from '../../../api/types'
import { Button } from '../../design-system/button/Button'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { dueDateSchema, type DueDateForm as DueDateValues } from '../../../lib/schemas'

type DueDateFormProps = {
  obligation: Obligation
  onClose: () => void
}

/** Dates an obligation of the catalog that was never done, with the day it must be done by. */
export function DueDateForm({ obligation, onClose }: DueDateFormProps): ReactElement {
  const { t } = useTranslation()
  const setDueDate = useSetObligationDueDate()
  const form = useForm<DueDateValues>({ resolver: zodResolver(dueDateSchema), defaultValues: { dueDate: '' } })
  const error = form.formState.errors.dueDate?.message
  const id = `due-date-${obligation.id}`

  const submit = form.handleSubmit(async ({ dueDate }) => {
    const ok = await setDueDate.mutateAsync({ id: obligation.id, dueDate }).then(() => true, () => false)
    if (ok) onClose()
  })

  return (
    <Stack component="form" onSubmit={submit} noValidate sx={{ gap: 1.5, borderRadius: 1, border: 1, borderColor: 'divider', p: 1.5 }}>
      <Field label={t('Must be done by')} htmlFor={id} error={error}>
        <Input id={id} type="date" aria-invalid={!!error} {...form.register('dueDate')} />
      </Field>
      {setDueDate.isError && <ErrorNote>{errorMessage(setDueDate.error)}</ErrorNote>}
      <Box sx={{ display: 'flex', gap: 1 }}>
        <Button variant="contained" type="submit" fullWidth={false} disabled={setDueDate.isPending}>{setDueDate.isPending ? t('Sending…') : t('Save date')}</Button>
        <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
      </Box>
    </Stack>
  )
}
