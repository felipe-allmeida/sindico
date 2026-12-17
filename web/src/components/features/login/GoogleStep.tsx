import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { errorMessage } from '../../../api/client'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { loadGoogle } from '../../../lib/google'
import { rememberThisDevice, signInWith, stepSx, useEnter, type CondoChoice } from './login'

type GoogleStepProps = {
  /** Whether the person chose to remember this device. */
  remember: boolean
  clientId: string
  onChoose: (choice: CondoChoice) => void
}

/** The official button of Google. Google returns an ID token, which the server checks before opening the session. */
export function GoogleStep({ clientId, remember, onChoose }: GoogleStepProps): ReactElement {
  const { t } = useTranslation()
  const enter = useEnter()
  const done = useRef({ enter, onChoose, remember })
  done.current = { enter, onChoose, remember }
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
              const result = await signInWith({ path: '/auth/google', body: { idToken: credential ?? '', ...rememberThisDevice(done.current.remember) } })
              if ('condos' in result) done.current.onChoose(result)
              else done.current.enter(result)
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
