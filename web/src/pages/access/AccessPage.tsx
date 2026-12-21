import Box from '@mui/material/Box'
import MuiLink from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { api, ApiError, errorMessage } from '../../api/client'
import { CondoStep } from '../../components/features/login/CondoStep'
import { stepSx, useProof, type CondoChoice } from '../../components/features/login/login'
import { Button } from '../../components/design-system/button/Button'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Field } from '../../components/design-system/field/Field'
import { PasswordInput } from '../../components/design-system/password-input/PasswordInput'
import { newPasswordSchema, type NewPasswordForm } from '../../lib/schemas'

/** The token of the link: what follows the # of the address, which never reaches the server logs. */
const tokenOfAddress = () => window.location.hash.replace(/^#/, '')

/**
 * Where a person who got a link by e-mail creates or changes their password and is signed in, in the column of the frame of
 * the sign-in.
 * @remarks The token is read from the hash of the address, which is cleared once read. The link is of the person, not of a
 * building, so a person of several buildings chooses which one to open, and the same password goes again with the choice.
 */
export function AccessPage() {
  const { t } = useTranslation()
  // Read while drawing and kept: the address is cleared right after, and drawing again must still find the token.
  const [token] = useState(tokenOfAddress)
  const person = useQuery({
    queryKey: ['access-link', token],
    queryFn: () => api<{ email: string }>('/auth/access-link/read', { method: 'POST', body: { token } }),
    enabled: token !== '',
    retry: false,
    refetchOnWindowFocus: false,
    staleTime: Infinity,
  })

  useEffect(() => {
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
  }, [])

  const invalid = token === '' || (person.error instanceof ApiError && person.error.code === 'auth.invalid_link')
  return (
    <>
      <Typography variant="h5" component="p" sx={{ lineHeight: 1.45, color: 'primary.main' }}>{t('Condo panel')}</Typography>
      {invalid ? (
        <>
          <ErrorNote>{token === '' ? t('This link is no longer valid. Request a new one.') : errorMessage(person.error)}</ErrorNote>
          <MuiLink component={Link} to="/login" sx={{ mt: 2, display: 'inline-block', typography: 'body2', textUnderlineOffset: 4 }}>{t('Go to the sign-in')}</MuiLink>
        </>
      ) : person.isError && !person.isFetching ? (
        // The link may be fine: the server did not answer or asked to wait. The address no longer has the token, so reloading would lose it.
        <>
          <ErrorNote>{errorMessage(person.error)}</ErrorNote>
          <Box sx={{ mt: 2 }}><Button variant="outlined" onClick={() => void person.refetch()}>{t('Try again')}</Button></Box>
        </>
      ) : person.data ? (
        <NewPassword token={token} email={person.data.email} />
      ) : (
        <Typography role="status" sx={{ mt: 2.5, color: 'text.secondary' }}>{t('Loading…')}</Typography>
      )}
    </>
  )
}

/**
 * The new password, typed twice, and the choice of the building when the person has more than one.
 * @remarks The form keeps its values here, above both, so going back from the choice shows the passwords as typed.
 */
function NewPassword({ token, email }: { token: string; email: string }) {
  const { t } = useTranslation()
  const [choice, setChoice] = useState<CondoChoice | null>(null)
  const { failure, prove } = useProof(setChoice)
  const form = useForm<NewPasswordForm>({ resolver: zodResolver(newPasswordSchema), defaultValues: { password: '', repeat: '' } })
  const errors = form.formState.errors

  const submit = form.handleSubmit(({ password }) => prove({ path: '/auth/access-link', body: { token, password } }))

  return (
    <>
      <Typography variant="headline" component="h1" sx={{ mt: 0.5, lineHeight: 1.25 }}>{t('Your password')}</Typography>
      <Typography sx={{ mt: 1, color: 'text.secondary' }}>{t('This is the password of {{email}} in the panel.', { email })}</Typography>
      {choice !== null ? (
        <CondoStep choice={choice} onBack={() => setChoice(null)} backLabel={t('Go back')} />
      ) : (
        <Box component="form" onSubmit={submit} noValidate sx={stepSx}>
          <Field label={t('New password')} htmlFor="password" error={errors.password?.message}>
            <PasswordInput id="password" autoComplete="new-password" autoFocus aria-invalid={!!errors.password}
              aria-describedby={errors.password ? 'password-error' : undefined} {...form.register('password')} />
          </Field>
          <Field label={t('Repeat the password')} htmlFor="repeat" error={errors.repeat?.message}>
            <PasswordInput id="repeat" autoComplete="new-password" aria-invalid={!!errors.repeat}
              aria-describedby={errors.repeat ? 'repeat-error' : undefined} {...form.register('repeat')} />
          </Field>
          {failure && <ErrorNote>{failure}</ErrorNote>}
          <Button variant="contained" type="submit" disabled={form.formState.isSubmitting}>{t('Save and sign in')}</Button>
        </Box>
      )}
    </>
  )
}
