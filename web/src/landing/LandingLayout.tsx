import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Container from '@mui/material/Container'
import GlobalStyles from '@mui/material/GlobalStyles'
import IconButton from '@mui/material/IconButton'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactElement, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '../components/design-system/icon/Icon'
import { provider } from './contact'
import { ProposalButton } from './ProposalButton'

export const landingContainer = { maxWidth: 1120 } as const

const keyboardFocus = { outline: '2px solid', outlineOffset: 3, outlineColor: 'primary.main' } as const

export const railAction = {
  bgcolor: 'rail.contrastText',
  color: 'rail.main',
  '&:hover': { bgcolor: 'rail.contrastText', opacity: 0.9 },
  '&:focus-visible': { ...keyboardFocus, outlineColor: 'rail.contrastText' },
} as const

type LandingLayoutProps = { contactUrl: string | null; children: ReactNode }
type LandingMenuProps = { links: readonly { href: string; label: string }[] }

/** The site navigation and contact information around the public landing page. */
export function LandingLayout({ contactUrl, children }: LandingLayoutProps): ReactElement {
  const { t } = useTranslation()
  const links = [
    { href: '#how-it-works', label: t('How it works') },
    { href: '#how-to-hire', label: t('How to hire') },
    { href: '#services', label: t('Services') },
    { href: '#whatsapp', label: t('WhatsApp') },
    { href: '#faq', label: t('Frequent questions') },
  ]
  return (
    <>
      <GlobalStyles styles={{ '@media (prefers-reduced-motion: no-preference)': { html: { scrollBehavior: 'smooth' } } }} />
      <Box component="header" data-landing-header sx={{
        bgcolor: 'background.paper', borderBottom: 1, borderColor: 'divider',
        position: { xs: 'relative', lg: 'static' }, zIndex: { xs: 2, lg: 'auto' },
      }}>
        <Container maxWidth={false} sx={{
          ...landingContainer, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          gap: { xs: 1, lg: 2 }, py: { xs: 1, lg: 1.5 },
        }}>
          <Link href="/" underline="none" variant="heading" sx={{
            display: 'inline-flex', alignItems: 'center', minHeight: { xs: 44, lg: 0 }, mr: { xs: 'auto', lg: 0 },
          }}>{t('Sindico')}</Link>
          <Stack component="nav" aria-label={t('Main navigation')} direction="row" spacing={2.5}
            sx={{ display: { xs: 'none', lg: 'flex' } }}>
            {links.map(({ href, label }) => (
              <Link key={href} href={href} underline="hover" variant="body2" sx={{ py: 0.75 }}>{label}</Link>
            ))}
          </Stack>
          <Stack direction="row" spacing={{ xs: 0.75, lg: 1 }} sx={{ alignItems: 'center', flex: 'none' }}>
            <IconButton type="button" aria-label={t('Dark theme')} aria-pressed={false} data-landing-theme-toggle hidden
              sx={{
                width: { xs: 44, lg: 40 }, height: { xs: 44, lg: 40 }, flex: 'none', border: 1, borderColor: 'divider',
                '&[hidden]': { display: 'none' }, '&[aria-pressed="true"]': { bgcolor: 'primary.soft' },
                '&:focus-visible': keyboardFocus,
              }}>
              <Icon name="DarkMode" size={20} />
            </IconButton>
            <Button href="/app/" variant="outlined" sx={{
              minHeight: { xs: 44, lg: 40 }, px: { xs: 1.25, lg: 2 }, '&:focus-visible': keyboardFocus,
            }}>
              {t('Sign in')}
            </Button>
            <LandingMenu links={links} />
          </Stack>
        </Container>
      </Box>

      <Box component="main">{children}</Box>

      <Box component="footer" sx={{ bgcolor: 'rail.main', color: 'rail.contrastText' }}>
        <Container maxWidth={false} sx={{ ...landingContainer, pt: { xs: 5, md: 7 }, pb: 9 }}>
          <Box sx={{ display: 'grid', gap: { xs: 3, md: 4 }, gridTemplateColumns: { md: '1.4fr 1fr 1fr' } }}>
            <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
              <Typography variant="heading" component="h2">{t('Want this in your building?')}</Typography>
              <Typography>{t('Tell us how the building is and we show the panel working.')}</Typography>
              {contactUrl && <ProposalButton href={contactUrl} sx={railAction} />}
            </Stack>
            <Stack component="nav" aria-label={t('Footer navigation')} spacing={1} sx={{ alignItems: 'flex-start' }}>
              <Typography variant="title" component="h2">{t('Explore')}</Typography>
              {links.map(({ href, label }) => <Link key={href} href={href} underline="hover">{label}</Link>)}
              <Link href="#on-your-phone" underline="hover">{t('What the building follows on the phone')}</Link>
            </Stack>
            {contactUrl && (
              <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
                <Typography variant="title" component="h2">{t('Contact')}</Typography>
                <Link href={contactUrl}>{t('Talk on WhatsApp')}</Link>
              </Stack>
            )}
          </Box>
          <Typography variant="body2" sx={{ mt: 4, pt: 2.5, borderTop: 1, borderColor: 'rail.soft' }}>
            {t('Sindico is a service by PampaDevs (CNPJ {{taxId}}), serving Porto Alegre and its metropolitan region.', { taxId: provider.taxId })}
          </Typography>
        </Container>
      </Box>

      {contactUrl && (
        <IconButton href={contactUrl} aria-label={t('Talk on WhatsApp')}
          sx={{
            position: 'fixed', right: 'max(16px, env(safe-area-inset-right))', bottom: 'max(16px, env(safe-area-inset-bottom))',
            zIndex: 1, width: 52, height: 52, bgcolor: 'whatsapp.main', color: 'whatsapp.contrastText',
            '&:hover': { bgcolor: 'whatsapp.main' },
            '&:focus-visible': { ...keyboardFocus, outlineColor: 'text.primary' },
          }}>
          <Icon name="WhatsApp" size={26} />
        </IconButton>
      )}
    </>
  )
}

/** The header links, behind a native disclosure on smaller screens. */
function LandingMenu({ links }: LandingMenuProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Box component="details" data-landing-menu sx={{
      display: { xs: 'block', lg: 'none' },
      '&[open] > summary': { bgcolor: 'primary.soft', color: 'primary.main' },
    }}>
      <Box component="summary" aria-controls="landing-mobile-navigation" sx={{
        display: 'flex', alignItems: 'center', gap: 0.75, minHeight: 44, px: 1.5,
        listStyle: 'none', cursor: 'pointer', border: 1, borderColor: 'divider', borderRadius: 999,
        '&::-webkit-details-marker': { display: 'none' },
        '&:focus-visible': keyboardFocus,
        '@media (max-width: 359px)': { '& > svg': { display: 'none' } },
      }}>
        <Icon name="Menu" size={20} />
        <Typography component="span" variant="body2" sx={{ fontWeight: 600 }}>{t('Menu')}</Typography>
      </Box>

      <Box component="nav" id="landing-mobile-navigation" aria-label={t('Main navigation')} sx={{
        position: 'absolute', top: '100%', insetInline: 0, bgcolor: 'background.paper',
        borderTop: 1, borderBottom: 1, borderColor: 'divider', maxHeight: 'calc(100dvh - 60px)', overflowY: 'auto',
      }}>
        <Container maxWidth={false} sx={{ ...landingContainer, py: 1 }}>
          {links.map(({ href, label }) => (
            <Link key={href} href={href} underline="none" sx={{
              display: 'flex', alignItems: 'center', minHeight: 44, px: 1.5, py: 0.75, borderRadius: 1,
              '&:hover': { bgcolor: 'primary.soft', color: 'primary.main' },
              '&:focus-visible': { ...keyboardFocus, outlineOffset: -2 },
            }}>
              {label}
            </Link>
          ))}
        </Container>
      </Box>
    </Box>
  )
}
