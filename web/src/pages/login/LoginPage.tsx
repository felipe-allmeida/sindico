import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useLocation, useNavigate } from 'react-router'
import { Trans, useTranslation } from 'react-i18next'
import { api, errorMessage } from '../../api/client'
import { useSignInOptions } from '../../api/queries'
import type { Session } from '../../api/types'
import { session } from '../../app/session'
import { Button } from '../../components/base/Button'
import { ErrorNote } from '../../components/base/ErrorNote'
import { Field } from '../../components/base/Field'
import { Input } from '../../components/base/Input'
import { loadGoogle } from '../../lib/google'
import { codeSchema, emailSchema, type CodeForm, type EmailForm } from '../../lib/schemas'

export function LoginPage() {
  const { t } = useTranslation()
  const [email, setEmail] = useState<string | null>(null)
  const options = useSignInOptions()
  const googleClientId = options.data?.googleClientId ?? null
  const emailCode = options.data?.emailCode ?? true

  return (
    <div className="grid min-h-full place-items-center px-4 py-10">
      <div className="w-full max-w-[400px] rounded-card border border-line bg-surface p-7">
        <p className="font-display text-body font-bold text-accent">{t('Condo panel')}</p>
        <h1 className="mt-1 text-headline leading-tight">{t('Sign in to the panel')}</h1>
        {options.isPending ? (
          <p role="status" className="mt-5 text-muted">{t('Loading…')}</p>
        ) : email !== null ? (
          <CodeStep email={email} onBack={() => setEmail(null)} />
        ) : (
          <>
            {googleClientId && <GoogleStep clientId={googleClientId} />}
            {googleClientId && emailCode && (
              <p className="mt-5 flex items-center gap-3 text-small text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">
                {t('or')}
              </p>
            )}
            {emailCode && <EmailStep onSent={setEmail} autoFocus={!googleClientId} />}
            {!googleClientId && !emailCode && <div className="mt-5"><ErrorNote>{t('Signing in is not available right now. Try again later.')}</ErrorNote></div>}
          </>
        )}
      </div>
    </div>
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
    <div className="mt-5 flex flex-col gap-3">
      <p className="text-muted">{t('Use the Google account of the e-mail registered in your building.')}</p>
      <div ref={holder} className="flex min-h-[44px] justify-center" />
      {failure && <ErrorNote>{failure}</ErrorNote>}
    </div>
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
    <form onSubmit={submit} noValidate className="mt-5 flex flex-col gap-4">
      <p className="text-muted">{t('We send a 6-digit code to your e-mail. There is no password.')}</p>
      <Field label={t('E-mail')} htmlFor="email" error={error}>
        <Input id="email" type="email" autoComplete="email" autoFocus={autoFocus} aria-invalid={!!error} aria-describedby={error ? 'email-error' : undefined}
          {...form.register('email')} />
      </Field>
      {failure && <ErrorNote>{failure}</ErrorNote>}
      <Button type="submit" disabled={form.formState.isSubmitting}>{t('Get code')}</Button>
    </form>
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
    <form onSubmit={submit} noValidate className="mt-5 flex flex-col gap-4">
      <p className="text-muted">
        <Trans i18nKey="If <bold>{{email}}</bold> has access, the code arrives in a moment. It is valid for 10 minutes."
          values={{ email }} components={{ bold: <b className="text-ink" /> }} />
      </p>
      <Field label={t('Code')} htmlFor="code" error={error}
        hint={import.meta.env.DEV ? t('In development the code appears in the API log.') : undefined}>
        <Input id="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus aria-invalid={!!error}
          aria-describedby={error ? 'code-error' : undefined}
          className="text-center font-display text-heading tracking-[0.35em]" {...form.register('code')} />
      </Field>
      {failure && <ErrorNote>{failure}</ErrorNote>}
      {resent && <p role="status" className="text-small text-muted">{t('We sent a new code.')}</p>}
      <Button type="submit" disabled={form.formState.isSubmitting}>{t('Sign in')}</Button>
      <div className="flex justify-between text-small">
        <button type="button" className="underline underline-offset-4" onClick={onBack}>{t('Use another e-mail')}</button>
        <button type="button" className="underline underline-offset-4" onClick={resend}>{t('Resend code')}</button>
      </div>
    </form>
  )
}
