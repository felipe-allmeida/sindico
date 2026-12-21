import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { loadGoogle } from '../../../lib/google'
import { useProof, type CondoChoice } from './login'

/** The widest button Google draws that still fits the column of the sign-in. */
const widest = 380

type GoogleStepProps = {
  /** Whether the person chose to remember this device. */
  remember: boolean
  clientId: string
  onChoose: (choice: CondoChoice) => void
}

/** The official button of Google, as wide as the form. Google returns an ID token, which the server checks before opening the session. */
export function GoogleStep({ clientId, remember, onChoose }: GoogleStepProps): ReactElement {
  const { t } = useTranslation()
  const { failure, setFailure, prove } = useProof(onChoose, remember)
  const holder = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let active = true
    loadGoogle()
      .then((google) => {
        if (!active || !holder.current) return
        google.initialize({ client_id: clientId, callback: ({ credential }) => prove({ path: '/auth/google', body: { idToken: credential ?? '' } }) })
        google.renderButton(holder.current, {
          type: 'standard', theme: 'outline', size: 'large', text: 'signin_with', shape: 'pill', locale: 'pt-BR',
          width: Math.min(widest, holder.current.clientWidth || widest),
        })
      })
      .catch(() => {
        if (active) setFailure(t('Could not load the Google sign-in. Check your connection and reload the page.'))
      })
    return () => {
      active = false
    }
  }, [clientId, prove, setFailure, t])

  return (
    <>
      <Box ref={holder} sx={{ display: 'flex', minHeight: 44, justifyContent: 'center' }} />
      {failure && <ErrorNote>{failure}</ErrorNote>}
    </>
  )
}
