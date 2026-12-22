import Box from '@mui/material/Box'
import MuiLink from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { useSignInOptions } from '../../api/queries'
import { Checkbox } from '../../components/design-system/checkbox/Checkbox'
import type { CondoChoice } from '../../components/features/login/login'
import { CondoStep } from '../../components/features/login/CondoStep'
import { CodeStep } from '../../components/features/login/CodeStep'
import { EmailStep } from '../../components/features/login/EmailStep'
import { ForgotStep } from '../../components/features/login/ForgotStep'
import { PasswordStep } from '../../components/features/login/PasswordStep'
import { ProviderSteps } from '../../components/features/login/ProviderSteps'
import { legalPaths } from '../../legal/paths'

/**
 * The sign-in, in the column of the frame of the sign-in: the providers the server has, then the e-mail and the password.
 * Where the server sends e-mail, a link leads to the code by e-mail instead, and Create or change the password asks for a
 * link to the person's e-mail.
 * @remarks When the server cannot say which ways it offers, the password is still there, and nothing else.
 */
export function LoginPage() {
  const { t } = useTranslation()
  const [byCode, setByCode] = useState(false)
  const [email, setEmail] = useState<string | null>(null)
  // The e-mail carried to the request of a link to create or change the password, while it is open.
  const [forgot, setForgot] = useState<string | null>(null)
  const [choice, setChoice] = useState<CondoChoice | null>(null)
  const [remember, setRemember] = useState(false)
  const options = useSignInOptions()
  const googleClientId = options.data?.googleClientId ?? null
  const appleClientId = options.data?.appleClientId ?? null
  const facebookAppId = options.data?.facebookAppId ?? null
  const emailCode = options.data?.emailCode ?? false
  const passwordLink = options.data?.passwordLink ?? false
  const providers = googleClientId !== null || appleClientId !== null || facebookAppId !== null

  // The same choice for every way to sign in, under the step it applies to.
  const rememberChoice = (
    <Box sx={{ mt: 2 }}>
      <Checkbox id="remember-device" label={t('Remember this device for 30 days')} checked={remember}
        onChange={(event) => setRemember(event.target.checked)} />
      <Typography variant="caption" sx={{ display: 'block', color: 'text.secondary' }}>
        {t('You will not need to sign in to come back. Leave it unchecked on a shared computer.')}
      </Typography>
    </Box>
  )

  return (
    <>
      <Typography variant="h5" component="p" sx={{ lineHeight: 1.45, color: 'primary.main' }}>{t('Condo panel')}</Typography>
      <Typography variant="headline" component="h1" sx={{ mt: 0.5, lineHeight: 1.25 }}>{t('Sign in to the panel')}</Typography>
      <Typography sx={{ mt: 1, color: 'text.secondary' }}>{t('Use the e-mail registered in your building.')}</Typography>
      {options.isPending ? (
        <Typography role="status" sx={{ mt: 2.5, color: 'text.secondary' }}>{t('Loading…')}</Typography>
      ) : choice !== null ? (
        <CondoStep choice={choice} onBack={() => { setChoice(null); setEmail(null) }} />
      ) : email !== null ? (
        <>
          <CodeStep email={email} remember={remember} onBack={() => setEmail(null)} onChoose={setChoice} />
          {rememberChoice}
        </>
      ) : forgot !== null ? (
        <ForgotStep email={forgot} onBack={() => setForgot(null)} />
      ) : byCode ? (
        <>
          <EmailStep onSent={setEmail} onBack={() => setByCode(false)} />
          {rememberChoice}
        </>
      ) : (
        <>
          {providers && <ProviderSteps googleClientId={googleClientId} appleClientId={appleClientId} facebookAppId={facebookAppId} remember={remember} onChoose={setChoice} />}
          {providers && (
            <Typography variant="body2"
              sx={{ mt: 2.5, display: 'flex', alignItems: 'center', gap: 1.5, color: 'text.secondary', '&::before, &::after': { content: '""', height: '1px', flex: 1, bgcolor: 'divider' } }}>
              {t('or with e-mail and password')}
            </Typography>
          )}
          <PasswordStep remember={remember} onChoose={setChoice} onForgot={passwordLink ? setForgot : undefined} autoFocus={!providers} />
          {rememberChoice}
          <Typography variant="body2" sx={{ mt: 2.5, color: 'text.secondary' }}>{t('No access yet? Talk to the team of your building.')}</Typography>
          {emailCode && (
            <MuiLink component="button" type="button" sx={{ mt: 1.5, typography: 'body2', color: 'text.secondary', textUnderlineOffset: 4 }} onClick={() => setByCode(true)}>
              {t('Get a code by e-mail')}
            </MuiLink>
          )}
        </>
      )}
      <Typography variant="caption" sx={{ display: 'block', mt: 3, color: 'text.secondary', '& a': { color: 'inherit', textUnderlineOffset: 3 } }}>
        <Trans i18nKey="By signing in, you agree to the <terms>Terms of service</terms> and the <privacy>Privacy policy</privacy>."
          components={{ terms: <MuiLink href={legalPaths.terms} />, privacy: <MuiLink href={legalPaths.privacy} /> }} />
      </Typography>
    </>
  )
}
