import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import MuiLink from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { errorMessage } from '../../../api/client'
import { useRequestPasswordLink } from '../../../api/queries'
import { Button } from '../../design-system/button/Button'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { emailSchema, type EmailForm } from '../../../lib/schemas'
import { stepSx } from './login'

type ForgotStepProps = {
  /** The e-mail typed on the password step, to start from. */
  email: string
  /** Goes back to the password. */
  onBack: () => void
}

/**
 * Asks for a link to create or change the password, sent to the person's own e-mail.
 * @remarks Once the server takes the request, the screen says the same thing for any e-mail, registered or not, as the
 * server does. What the server refuses, such as a server that sends no e-mail, shows its message and keeps the form.
 */
export function ForgotStep({ email, onBack }: ForgotStepProps): ReactElement {
  const { t } = useTranslation()
  const request = useRequestPasswordLink()
  const form = useForm<EmailForm>({ resolver: zodResolver(emailSchema), defaultValues: { email } })
  const error = form.formState.errors.email?.message

  // A refusal shows from the state of the request, so the promise has nothing more to say.
  const submit = form.handleSubmit(({ email: address }) => request.mutateAsync(address).catch(() => {}))

  return (
    <Box component="form" onSubmit={submit} noValidate sx={stepSx}>
      {request.isSuccess ? (
        <Typography role="status" sx={{ color: 'text.secondary' }}>{t('If this e-mail is registered, we sent a link to it. It is valid for 1 hour.')}</Typography>
      ) : (
        <>
          <Typography sx={{ color: 'text.secondary' }}>{t('We will send a link to your e-mail to create or change the password.')}</Typography>
          <Field label={t('E-mail')} htmlFor="email" error={error}>
            {/* The person asked for the link just now, so the e-mail is where they look next. */}
            <Input id="email" type="email" autoComplete="email" autoFocus aria-invalid={!!error} aria-describedby={error ? 'email-error' : undefined}
              {...form.register('email')} />
          </Field>
          {request.isError && <ErrorNote>{errorMessage(request.error)}</ErrorNote>}
          <Button variant="contained" type="submit" disabled={form.formState.isSubmitting}>{t('Send link')}</Button>
        </>
      )}
      <MuiLink component="button" type="button" sx={{ typography: 'body2', textUnderlineOffset: 4, alignSelf: 'flex-start' }} onClick={onBack}>
        {t('Back to sign in')}
      </MuiLink>
    </Box>
  )
}
