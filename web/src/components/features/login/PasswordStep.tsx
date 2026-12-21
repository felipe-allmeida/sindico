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
  /** Whether the person chose to remember this device. */
  remember: boolean
  onChoose: (choice: CondoChoice) => void
  /** Opens the request of a link to create or change the password, with the e-mail typed so far. Absent where the server sends no e-mail. */
  onForgot?: (email: string) => void
  autoFocus: boolean
}

/**
 * The e-mail and the password. A wrong password shows the message of the server and keeps what was typed.
 * @remarks Create or change the password is always there, but works only where the server sends e-mail; elsewhere it
 * says it is coming soon.
 */
export function PasswordStep({ remember, onChoose, onForgot, autoFocus }: PasswordStepProps): ReactElement {
  const { t } = useTranslation()
  const { failure, prove } = useProof(onChoose, remember)
  const form = useForm<PasswordSignInForm>({ resolver: zodResolver(passwordSignInSchema), defaultValues: { email: '', password: '' } })
  const errors = form.formState.errors

  const submit = form.handleSubmit((body) => prove({ path: '/auth/password', body }))

  const forgot = onForgot ? (
    <MuiLink component="button" type="button" sx={{ typography: 'body2', textUnderlineOffset: 4 }} onClick={() => onForgot(form.getValues('email').trim())}>
      {t('Create or change the password')}
    </MuiLink>
  ) : (
    // Disabled by aria-disabled and not by disabled, so the keyboard still reaches it and its explanation is read.
    <Tooltip title={t('Coming soon.')}>
      <MuiLink component="button" type="button" aria-disabled="true" underline="none" sx={{ typography: 'body2', color: 'text.disabled', cursor: 'default' }}>
        {t('Create or change the password')}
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
