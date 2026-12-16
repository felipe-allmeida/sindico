import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import MuiLink from '@mui/material/Link'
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
  /** Goes back to the password. */
  onBack: () => void
}

/** The e-mail that gets a code, the way in offered where the server sends e-mail. */
export function EmailStep({ onSent, onBack }: EmailStepProps): ReactElement {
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
      <Typography sx={{ color: 'text.secondary' }}>{t('We send a 6-digit code to your e-mail.')}</Typography>
      <Field label={t('E-mail')} htmlFor="email" error={error}>
        {/* The person asked for the code just now, so the e-mail is where they type next. */}
        <Input id="email" type="email" autoComplete="email" autoFocus aria-invalid={!!error} aria-describedby={error ? 'email-error' : undefined}
          {...form.register('email')} />
      </Field>
      {failure && <ErrorNote>{failure}</ErrorNote>}
      <Button variant="contained" type="submit" disabled={form.formState.isSubmitting}>{t('Get code')}</Button>
      <MuiLink component="button" type="button" sx={{ typography: 'body2', textUnderlineOffset: 4, alignSelf: 'flex-start' }} onClick={onBack}>
        {t('Sign in with password')}
      </MuiLink>
    </Box>
  )
}
