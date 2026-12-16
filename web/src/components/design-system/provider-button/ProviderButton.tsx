import MuiButton from '@mui/material/Button'
import type { Theme } from '@mui/material/styles'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'

/**
 * The brand colours of the providers, which their rules for a sign-in button ask for and which the theme does not have.
 * Apple asks for a black button on a light background and a white one on a dark background.
 */
const apple = {
  light: { main: '#000000', hover: '#262626', contrastText: '#FFFFFF' },
  dark: { main: '#FFFFFF', hover: '#E6E6E6', contrastText: '#000000' },
}
const facebook = { main: '#1877F2', contrastText: '#FFFFFF' }

function AppleLogo(): ReactElement {
  return (
    <svg aria-hidden viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
      <path d="M16.37 12.6c-.02-2.3 1.88-3.4 1.96-3.46-1.07-1.56-2.73-1.78-3.32-1.8-1.41-.14-2.76.83-3.47.83-.72 0-1.82-.81-3-.79-1.54.02-2.96.9-3.76 2.28-1.6 2.78-.41 6.9 1.15 9.15.76 1.1 1.67 2.34 2.86 2.3 1.15-.05 1.58-.74 2.97-.74 1.38 0 1.77.74 2.98.72 1.23-.02 2.01-1.12 2.76-2.23.87-1.28 1.23-2.51 1.25-2.58-.03-.01-2.39-.92-2.38-3.68zM14.1 5.85c.63-.77 1.06-1.83.94-2.89-.91.04-2.01.61-2.66 1.37-.58.67-1.09 1.76-.96 2.8 1.02.08 2.05-.51 2.68-1.28z" />
    </svg>
  )
}

function FacebookLogo(): ReactElement {
  return (
    <svg aria-hidden viewBox="0 0 24 24" width="18" height="18">
      <circle cx="12" cy="12" r="12" fill={facebook.main} />
      <path fill={facebook.contrastText} d="M15.1 15.5l.5-3.2h-3.1v-2.1c0-.9.4-1.7 1.8-1.7h1.4V5.8s-1.3-.2-2.5-.2c-2.5 0-4.2 1.5-4.2 4.3v2.4H6.3v3.2H9V24h3.4v-8.5h2.7z" />
    </svg>
  )
}

export type ProviderButtonProps = {
  provider: 'apple' | 'facebook'
  onClick: () => void
  disabled?: boolean
}

/**
 * The button that signs in with an account of Apple or Facebook: a pill the width of the form, with the mark of the
 * provider. Apple's is black with white text, and white with black text in the dark scheme, as Apple asks; Facebook's is
 * the neutral button with its blue mark.
 * @remarks Google draws its own button, so it is not one of these.
 */
export function ProviderButton({ provider, onClick, disabled }: ProviderButtonProps): ReactElement {
  const { t } = useTranslation()
  const look = {
    apple: {
      label: t('Sign in with Apple'),
      logo: <AppleLogo />,
      variant: 'contained' as const,
      sx: (theme: Theme) => ({
        bgcolor: apple.light.main, color: apple.light.contrastText, '&:hover': { bgcolor: apple.light.hover },
        ...theme.applyStyles('dark', { bgcolor: apple.dark.main, color: apple.dark.contrastText, '&:hover': { bgcolor: apple.dark.hover } }),
      }),
    },
    facebook: {
      label: t('Sign in with Facebook'),
      logo: <FacebookLogo />,
      variant: 'outlined' as const,
      sx: () => ({ color: 'text.primary' }),
    },
  }[provider]
  return (
    <MuiButton type="button" variant={look.variant} color="inherit" fullWidth disabled={disabled} onClick={onClick} startIcon={look.logo}
      sx={(theme) => ({ minHeight: 44, ...look.sx(theme) })}>
      {look.label}
    </MuiButton>
  )
}
