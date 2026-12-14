import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { api, errorMessage } from '../../../api/client'
import { Button } from '../../design-system/button/Button'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { emailSchema, type EmailForm } from '../../../lib/schemas'
import { stepSx } from './login'

type EmailStepProps = {
  onSent: (email: string) => void
  autoFocus: boolean
}

export function EmailStep({ onSent, autoFocus }: EmailStepProps): ReactElement {
  const { t } = useTranslation()
  const [failure, setFailure] = useState<string | null>(null)
  const form = useForm<EmailForm>({ resolver: zodResolver(emailSchema), defaultValues: { email: '' } })
  const error = form.formState.errors.email?.message

  const submit = form.handleSubmit(async ({ email }) => {
    setFailure(null)
    try {
      await api('/auth/request-code', { method: 'POST', body: { email } })
      onSent(email)
    } catch (e) {
      setFailure(errorMessage(e))
    }
  })

  return (
    <Box component="form" onSubmit={submit} noValidate sx={stepSx}>
      <Typography sx={{ color: 'text.secondary' }}>{t('We send a 6-digit code to your e-mail. There is no password.')}</Typography>
      <Field label={t('E-mail')} htmlFor="email" error={error}>
        <Input id="email" type="email" autoComplete="email" autoFocus={autoFocus} aria-invalid={!!error} aria-describedby={error ? 'email-error' : undefined}
          {...form.register('email')} />
      </Field>
      {failure && <ErrorNote>{failure}</ErrorNote>}
      <Button variant="contained" type="submit" disabled={form.formState.isSubmitting}>{t('Get code')}</Button>
    </Box>
  )
}
