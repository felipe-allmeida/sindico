import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSignInOptions } from '../../api/queries'
import { Checkbox } from '../../components/design-system/checkbox/Checkbox'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import type { CondoChoice } from '../../components/features/login/login'
import { CondoStep } from '../../components/features/login/CondoStep'
import { CodeStep } from '../../components/features/login/CodeStep'
import { GoogleStep } from '../../components/features/login/GoogleStep'
import { EmailStep } from '../../components/features/login/EmailStep'

export function LoginPage() {
  const { t } = useTranslation()
  const [email, setEmail] = useState<string | null>(null)
  const [choice, setChoice] = useState<CondoChoice | null>(null)
  const [remember, setRemember] = useState(false)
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
        ) : choice !== null ? (
          <CondoStep choice={choice} onBack={() => { setChoice(null); setEmail(null) }} />
        ) : email !== null ? (
          <CodeStep email={email} remember={remember} onBack={() => setEmail(null)} onChoose={setChoice} />
        ) : (
          <>
            {googleClientId && <GoogleStep clientId={googleClientId} remember={remember} onChoose={setChoice} />}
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
        {!options.isPending && choice === null && (googleClientId || emailCode) && (
          <Box sx={{ mt: 2 }}>
            <Checkbox id="remember-device" label={t('Remember this device for 30 days')} checked={remember}
              onChange={(event) => setRemember(event.target.checked)} />
            <Typography variant="caption" sx={{ display: 'block', color: 'text.secondary' }}>
              {t('You will not need a code to come back. Leave it unchecked on a shared computer.')}
            </Typography>
          </Box>
        )}
      </Box>
    </Box>
  )
}
