import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import MuiLink from '@mui/material/Link'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { Button } from '../../design-system/button/Button'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { PasswordInput } from '../../design-system/password-input/PasswordInput'
import { Tooltip } from '../../design-system/tooltip/Tooltip'
import { passwordSignInSchema, type PasswordSignInForm } from '../../../lib/schemas'
import { stepSx, useProof, type CondoChoice } from './login'

type PasswordStepProps = {
  onChoose: (choice: CondoChoice) => void
  autoFocus: boolean
}

/**
 * The e-mail and the password. A wrong password shows the message of the server and keeps what was typed.
 * @remarks Forgot the password is there but does nothing yet: it says to ask the team of the building for a new access link.
 */
export function PasswordStep({ onChoose, autoFocus }: PasswordStepProps): ReactElement {
  const { t } = useTranslation()
  const { failure, prove } = useProof(onChoose)
  const form = useForm<PasswordSignInForm>({ resolver: zodResolver(passwordSignInSchema), defaultValues: { email: '', password: '' } })
  const errors = form.formState.errors

  const submit = form.handleSubmit((body) => prove({ path: '/auth/password', body }))

  // Disabled by aria-disabled and not by disabled, so the keyboard still reaches it and its explanation is read.
  const forgot = (
    <Tooltip title={t('Coming soon. For now, ask the team of your building for a new access link.')}>
      <MuiLink component="button" type="button" aria-disabled="true" underline="none" sx={{ typography: 'body2', color: 'text.disabled', cursor: 'default' }}>
        {t('Forgot the password')}
      </MuiLink>
    </Tooltip>
  )

  return (
    <Box component="form" onSubmit={submit} noValidate sx={stepSx}>
      <Field label={t('E-mail')} htmlFor="email" error={errors.email?.message}>
        <Input id="email" type="email" autoComplete="email" autoFocus={autoFocus} aria-invalid={!!errors.email}
          aria-describedby={errors.email ? 'email-error' : undefined} {...form.register('email')} />
      </Field>
      <Field label={t('Password')} htmlFor="password" error={errors.password?.message} action={forgot}>
        <PasswordInput id="password" autoComplete="current-password" aria-invalid={!!errors.password}
          aria-describedby={errors.password ? 'password-error' : undefined} {...form.register('password')} />
      </Field>
      {failure && <ErrorNote>{failure}</ErrorNote>}
      <Button variant="contained" type="submit" disabled={form.formState.isSubmitting}>{t('Sign in')}</Button>
    </Box>
  )
}
