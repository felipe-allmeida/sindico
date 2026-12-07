import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useLocation, useNavigate } from 'react-router'
import { Trans, useTranslation } from 'react-i18next'
import { api, errorMessage } from '../api/client'
import type { Session } from '../api/types'
import { session } from '../app/session'
import { Button, ErrorNote, Field, inputClass } from '../components/ui'
import { codeSchema, emailSchema, type CodeForm, type EmailForm } from '../lib/schemas'

export function LoginPage() {
  const { t } = useTranslation()
  const [email, setEmail] = useState<string | null>(null)

  return (
    <div className="grid min-h-full place-items-center px-4 py-10">
      <div className="w-full max-w-[400px] rounded-2xl border border-line bg-surface p-7">
        <p className="font-display text-[15px] font-bold text-accent">{t('Condo panel')}</p>
        <h1 className="mt-1 text-[28px] leading-tight">{t('Sign in to the panel')}</h1>
        {email === null ? <EmailStep onSent={setEmail} /> : <CodeStep email={email} onBack={() => setEmail(null)} />}
      </div>
    </div>
  )
}

function EmailStep({ onSent }: { onSent: (email: string) => void }) {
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
        <input id="email" type="email" autoComplete="email" autoFocus aria-invalid={!!error} aria-describedby={error ? 'email-error' : undefined}
          className={inputClass} {...form.register('email')} />
      </Field>
      {failure && <ErrorNote>{failure}</ErrorNote>}
      <Button type="submit" disabled={form.formState.isSubmitting}>{t('Get code')}</Button>
    </form>
  )
}

function CodeStep({ email, onBack }: { email: string; onBack: () => void }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const [failure, setFailure] = useState<string | null>(null)
  const [resent, setResent] = useState(false)
  const form = useForm<CodeForm>({ resolver: zodResolver(codeSchema), defaultValues: { code: '' } })
  const error = form.formState.errors.code?.message

  const submit = form.handleSubmit(async ({ code }) => {
    setFailure(null)
    try {
      const result = await api<Session>('/auth/verify-code', { method: 'POST', body: { email, code } })
      session.set(result)
      const from = (location.state as { from?: string } | null)?.from
      navigate(result.role === 'Admin' ? '/admin' : from && from !== '/login' && from !== '/admin' ? from : '/', { replace: true })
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
        <input id="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus aria-invalid={!!error}
          aria-describedby={error ? 'code-error' : undefined}
          className={`${inputClass} text-center font-display text-2xl tracking-[0.35em]`} {...form.register('code')} />
      </Field>
      {failure && <ErrorNote>{failure}</ErrorNote>}
      {resent && <p role="status" className="text-[14px] text-muted">{t('We sent a new code.')}</p>}
      <Button type="submit" disabled={form.formState.isSubmitting}>{t('Sign in')}</Button>
      <div className="flex justify-between text-[14px]">
        <button type="button" className="underline underline-offset-4" onClick={onBack}>{t('Use another e-mail')}</button>
        <button type="button" className="underline underline-offset-4" onClick={resend}>{t('Resend code')}</button>
      </div>
    </form>
  )
}
