import Box from '@mui/material/Box'
import MuiLink from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useLocation, useNavigate } from 'react-router'
import { Trans, useTranslation } from 'react-i18next'
import { api, errorMessage } from '../../api/client'
import { useSignInOptions } from '../../api/queries'
import type { Session } from '../../api/types'
import { session } from '../../app/session/session'
import { Button } from '../../components/design-system/button/Button'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Field } from '../../components/design-system/field/Field'
import { Input } from '../../components/design-system/input/Input'
import { loadGoogle } from '../../lib/google'
import { codeSchema, emailSchema, type CodeForm, type EmailForm } from '../../lib/schemas'

/** A step of the sign-in, under the name of the panel. */
const stepSx = { mt: 2.5, display: 'flex', flexDirection: 'column', gap: 2 } as const
/** A small action under the form, underlined like a link. */
const smallLink = { typography: 'body2', textUnderlineOffset: 4 } as const

export function LoginPage() {
  const { t } = useTranslation()
  const [email, setEmail] = useState<string | null>(null)
  const options = useSignInOptions()
  const googleClientId = options.data?.googleClientId ?? null
  const emailCode = options.data?.emailCode ?? true

  return (
    <Box sx={{ display: 'grid', placeItems: 'center', px: 2, py: { xs: 5, md: 8 } }}>
      <Box sx={{ width: '100%', maxWidth: 400, borderRadius: 2, border: 1, borderColor: 'divider', bgcolor: 'background.paper', p: 3.5 }}>
        <Typography variant="h5" component="p" sx={{ lineHeight: 1.45, color: 'primary.main' }}>{t('Condo panel')}</Typography>
        <Typography variant="headline" component="h1" sx={{ mt: 0.5, lineHeight: 1.25 }}>{t('Sign in to the panel')}</Typography>
        {options.isPending ? (
          <Typography role="status" sx={{ mt: 2.5, color: 'text.secondary' }}>{t('Loading…')}</Typography>
        ) : email !== null ? (
          <CodeStep email={email} onBack={() => setEmail(null)} />
        ) : (
          <>
            {googleClientId && <GoogleStep clientId={googleClientId} />}
            {googleClientId && emailCode && (
              <Typography variant="body2"
                sx={{ mt: 2.5, display: 'flex', alignItems: 'center', gap: 1.5, color: 'text.secondary', '&::before, &::after': { content: '""', height: '1px', flex: 1, bgcolor: 'divider' } }}>
                {t('or')}
              </Typography>
            )}
            {emailCode && <EmailStep onSent={setEmail} autoFocus={!googleClientId} />}
            {!googleClientId && !emailCode && <Box sx={{ mt: 2.5 }}><ErrorNote>{t('Signing in is not available right now. Try again later.')}</ErrorNote></Box>}
          </>
        )}
      </Box>
    </Box>
  )
}

/** Opens the screen the person asked for, or the first one of their kind of session. */
function useEnter() {
  const navigate = useNavigate()
  const location = useLocation()
  return (result: Session) => {
    session.set(result)
    const from = (location.state as { from?: string } | null)?.from
    navigate(result.role === 'Admin' ? '/admin' : from && from !== '/login' && from !== '/admin' ? from : '/', { replace: true })
  }
}

/** The official button of Google. Google returns an ID token, which the server checks before opening the session. */
function GoogleStep({ clientId }: { clientId: string }) {
  const { t } = useTranslation()
  const enter = useEnter()
  const enterRef = useRef(enter)
  enterRef.current = enter
  const holder = useRef<HTMLDivElement>(null)
  const [failure, setFailure] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    loadGoogle()
      .then((google) => {
        if (!active || !holder.current) return
        google.initialize({
          client_id: clientId,
          callback: async ({ credential }) => {
            setFailure(null)
            try {
              enterRef.current(await api<Session>('/auth/google', { method: 'POST', body: { idToken: credential ?? '' } }))
            } catch (e) {
              setFailure(errorMessage(e))
            }
          },
        })
        google.renderButton(holder.current, { type: 'standard', theme: 'outline', size: 'large', text: 'signin_with', shape: 'pill', locale: 'pt-BR', width: Math.min(340, holder.current.clientWidth || 340) })
      })
      .catch(() => {
        if (active) setFailure(t('Could not load the Google sign-in. Check your connection and reload the page.'))
      })
    return () => {
      active = false
    }
  }, [clientId, t])

  return (
    <Box sx={{ ...stepSx, gap: 1.5 }}>
      <Typography sx={{ color: 'text.secondary' }}>{t('Use the Google account of the e-mail registered in your building.')}</Typography>
      <Box ref={holder} sx={{ display: 'flex', minHeight: 44, justifyContent: 'center' }} />
      {failure && <ErrorNote>{failure}</ErrorNote>}
    </Box>
  )
}

function EmailStep({ onSent, autoFocus }: { onSent: (email: string) => void; autoFocus: boolean }) {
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

function CodeStep({ email, onBack }: { email: string; onBack: () => void }) {
  const { t } = useTranslation()
  const enter = useEnter()
  const [failure, setFailure] = useState<string | null>(null)
  const [resent, setResent] = useState(false)
  const form = useForm<CodeForm>({ resolver: zodResolver(codeSchema), defaultValues: { code: '' } })
  const error = form.formState.errors.code?.message

  const submit = form.handleSubmit(async ({ code }) => {
    setFailure(null)
    try {
      enter(await api<Session>('/auth/verify-code', { method: 'POST', body: { email, code } }))
    } catch (e) {
      setFailure(errorMessage(e))
    }
  })

  async function resend() {
    setFailure(null)
    try {
      await api('/auth/request-code', { method: 'POST', body: { email } })
      setResent(true)
    } catch (e) {
      setFailure(errorMessage(e))
    }
  }

  return (
    <Box component="form" onSubmit={submit} noValidate sx={stepSx}>
      <Typography sx={{ color: 'text.secondary' }}>
        <Trans i18nKey="If <bold>{{email}}</bold> has access, the code arrives in a moment. It is valid for 10 minutes."
          values={{ email }} components={{ bold: <Box component="b" sx={{ color: 'text.primary' }} /> }} />
      </Typography>
      <Field label={t('Code')} htmlFor="code" error={error}
        hint={import.meta.env.DEV ? t('In development the code appears in the API log.') : undefined}>
        <Input id="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus aria-invalid={!!error}
          aria-describedby={error ? 'code-error' : undefined}
          sx={{ typography: 'heading', fontWeight: 400, '& input': { textAlign: 'center', letterSpacing: '0.35em' } }} {...form.register('code')} />
      </Field>
      {failure && <ErrorNote>{failure}</ErrorNote>}
      {resent && <Typography role="status" variant="body2" sx={{ color: 'text.secondary' }}>{t('We sent a new code.')}</Typography>}
      <Button variant="contained" type="submit" disabled={form.formState.isSubmitting}>{t('Sign in')}</Button>
      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
        <MuiLink component="button" type="button" sx={smallLink} onClick={onBack}>{t('Use another e-mail')}</MuiLink>
        <MuiLink component="button" type="button" sx={smallLink} onClick={resend}>{t('Resend code')}</MuiLink>
      </Box>
    </Box>
  )
}
