import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import MuiLink from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Trans, useTranslation } from 'react-i18next'
import { api, errorMessage } from '../../../api/client'
import { Button } from '../../design-system/button/Button'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { codeSchema, type CodeForm } from '../../../lib/schemas'
import { rememberThisDevice, signInWith, stepSx, useEnter, type CondoChoice } from './login'

/** A small action under the form, underlined like a link. */
const smallLink = { typography: 'body2', textUnderlineOffset: 4 } as const

type CodeStepProps = {
  /** Whether the person chose to remember this device. */
  remember: boolean
  email: string
  onBack: () => void
  onChoose: (choice: CondoChoice) => void
}

export function CodeStep({ email, remember, onBack, onChoose }: CodeStepProps): ReactElement {
  const { t } = useTranslation()
  const enter = useEnter()
  const [failure, setFailure] = useState<string | null>(null)
  const [resent, setResent] = useState(false)
  const form = useForm<CodeForm>({ resolver: zodResolver(codeSchema), defaultValues: { code: '' } })
  const error = form.formState.errors.code?.message

  const submit = form.handleSubmit(async ({ code }) => {
    setFailure(null)
    try {
      const result = await signInWith({ path: '/auth/verify-code', body: { email, code, ...rememberThisDevice(remember) } })
      if ('condos' in result) onChoose(result)
      else enter(result)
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
