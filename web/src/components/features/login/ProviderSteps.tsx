import Box from '@mui/material/Box'
import { useEffect, useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { ProviderButton } from '../../design-system/provider-button/ProviderButton'
import { appleRedirectUri, loadApple, type AppleId } from '../../../lib/apple'
import { loadFacebook, type FacebookSdk } from '../../../lib/facebook'
import { GoogleStep } from './GoogleStep'
import { useProof, type CondoChoice } from './login'

/** The answers of Apple that mean the person closed the popup or gave up, which is not a failure. */
const givenUp = ['popup_closed_by_user', 'user_cancelled_authorize']

type ProviderProps = {
  /** Whether the person chose to remember this device. */
  remember: boolean
  onChoose: (choice: CondoChoice) => void
}

/**
 * The button of Apple. The script of Apple loads with the screen, so the popup opens on the click itself, which the
 * browser only allows during the click.
 */
function AppleStep({ clientId, remember, onChoose }: ProviderProps & { clientId: string }): ReactElement {
  const { t } = useTranslation()
  const { failure, setFailure, prove } = useProof(onChoose, remember)
  const [apple, setApple] = useState<AppleId | null>(null)

  useEffect(() => {
    let active = true
    loadApple()
      .then((loaded) => {
        if (!active) return
        loaded.auth.init({ clientId, scope: 'email', redirectURI: appleRedirectUri(), usePopup: true })
        setApple(loaded)
      })
      .catch(() => {
        if (active) setFailure(t('Could not load the Apple sign-in. Check your connection and reload the page.'))
      })
    return () => {
      active = false
    }
  }, [clientId, setFailure, t])

  function signIn(loaded: AppleId) {
    setFailure(null)
    loaded.auth.signIn().then(
      ({ authorization }) => prove({ path: '/auth/apple', body: { idToken: authorization.id_token } }),
      (refusal: { error?: string } | undefined) => {
        if (!givenUp.includes(refusal?.error ?? '')) setFailure(t('Apple did not finish the sign-in. Try again.'))
      },
    )
  }

  return (
    <>
      <ProviderButton provider="apple" disabled={!apple} onClick={() => apple && signIn(apple)} />
      {failure && <ErrorNote>{failure}</ErrorNote>}
    </>
  )
}

/**
 * The button of Facebook. The SDK loads with the screen, so the popup opens on the click itself, which the browser
 * only allows during the click. A person who closes the popup is left as they were.
 */
function FacebookStep({ appId, remember, onChoose }: ProviderProps & { appId: string }): ReactElement {
  const { t } = useTranslation()
  const { failure, setFailure, prove } = useProof(onChoose, remember)
  const [facebook, setFacebook] = useState<FacebookSdk | null>(null)

  useEffect(() => {
    let active = true
    loadFacebook(appId)
      .then((loaded) => {
        if (active) setFacebook(loaded)
      })
      .catch(() => {
        if (active) setFailure(t('Could not load the Facebook sign-in. Check your connection and reload the page.'))
      })
    return () => {
      active = false
    }
  }, [appId, setFailure, t])

  function signIn(loaded: FacebookSdk) {
    setFailure(null)
    // The SDK refuses an async function, so the callback only starts the proof.
    loaded.login(({ authResponse }) => {
      if (authResponse) void prove({ path: '/auth/facebook', body: { accessToken: authResponse.accessToken } })
    }, { scope: 'email' })
  }

  return (
    <>
      <ProviderButton provider="facebook" disabled={!facebook} onClick={() => facebook && signIn(facebook)} />
      {failure && <ErrorNote>{failure}</ErrorNote>}
    </>
  )
}

type ProviderStepsProps = ProviderProps & {
  googleClientId: string | null
  appleClientId: string | null
  facebookAppId: string | null
}

/** The buttons of the providers the server has, one under the other: Google, Apple and Facebook. */
export function ProviderSteps({ googleClientId, appleClientId, facebookAppId, remember, onChoose }: ProviderStepsProps): ReactElement {
  return (
    <Box sx={{ mt: 2.5, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      {googleClientId && <GoogleStep clientId={googleClientId} remember={remember} onChoose={onChoose} />}
      {appleClientId && <AppleStep clientId={appleClientId} remember={remember} onChoose={onChoose} />}
      {facebookAppId && <FacebookStep appId={facebookAppId} remember={remember} onChoose={onChoose} />}
    </Box>
  )
}
