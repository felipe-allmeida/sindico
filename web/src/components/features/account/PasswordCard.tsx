import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { zodResolver } from '@hookform/resolvers/zod'
import type { ReactElement } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { errorMessage } from '../../../api/client'
import { useChangePassword, useMe } from '../../../api/queries'
import { useCurrentUser } from '../../../app/session/me'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { Done, useDone } from '../../design-system/done/Done'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { PasswordInput } from '../../design-system/password-input/PasswordInput'
import { changePasswordSchema, type ChangePasswordForm } from '../../../lib/schemas'

/**
 * The password of the person signed in on My account: created by who signs in another way, changed by who has one.
 * @remarks Who has a password types the current one first, so a session left open cannot take the account.
 */
export function PasswordCard(): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const fresh = useMe()
  const hasPassword = (fresh.data ?? me).hasPassword
  const save = useChangePassword()
  const [saved, setSaved] = useDone()

  return (
    <Card title={t('Password')}>
      {!hasPassword && (
        <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mb: 1.5 }}>
          {t('You do not have a password yet. Create one to sign in with your e-mail and password.')}
        </Typography>
      )}
      {/* Drawn again when the person gets a password, so the form asks for the current one from then on. */}
      <PasswordForm key={String(hasPassword)} hasPassword={hasPassword} save={save} saved={saved} onSaved={() => setSaved(t('Password saved'))} onSaving={() => setSaved(null)} />
    </Card>
  )
}

type PasswordFormProps = {
  hasPassword: boolean
  save: ReturnType<typeof useChangePassword>
  saved: string | null
  onSaved: () => void
  onSaving: () => void
}

function PasswordForm({ hasPassword, save, saved, onSaved, onSaving }: PasswordFormProps): ReactElement {
  const { t } = useTranslation()
  const form = useForm<ChangePasswordForm>({
    resolver: zodResolver(changePasswordSchema(hasPassword)),
    defaultValues: { current: '', password: '', repeat: '' },
  })
  const errors = form.formState.errors

  const submit = form.handleSubmit(async ({ current, password }) => {
    onSaving()
    const done = await save.mutateAsync(hasPassword ? { current, password } : { password }).then(() => true, () => false)
    if (!done) return
    form.reset()
    onSaved()
  })

  return (
    <Box component="form" onSubmit={submit} noValidate sx={{ display: 'grid', gap: 1.5 }}>
      {hasPassword && (
        <Field label={t('Current password')} htmlFor="current-password" error={errors.current?.message}>
          <PasswordInput id="current-password" autoComplete="current-password" aria-invalid={!!errors.current}
            aria-describedby={errors.current ? 'current-password-error' : undefined} {...form.register('current')} />
        </Field>
      )}
      <Field label={t('New password')} htmlFor="new-password" error={errors.password?.message}>
        <PasswordInput id="new-password" autoComplete="new-password" aria-invalid={!!errors.password}
          aria-describedby={errors.password ? 'new-password-error' : undefined} {...form.register('password')} />
      </Field>
      <Field label={t('Repeat the password')} htmlFor="repeat-password" error={errors.repeat?.message}>
        <PasswordInput id="repeat-password" autoComplete="new-password" aria-invalid={!!errors.repeat}
          aria-describedby={errors.repeat ? 'repeat-password-error' : undefined} {...form.register('repeat')} />
      </Field>
      {save.isError && <ErrorNote>{errorMessage(save.error)}</ErrorNote>}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
        <Button variant="contained" type="submit" fullWidth={false} disabled={save.isPending}>{t('Save password')}</Button>
        {saved && <Done>{saved}</Done>}
      </Box>
    </Box>
  )
}
