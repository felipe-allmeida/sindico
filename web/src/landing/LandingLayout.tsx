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
import { Brand } from '../components/design-system/brand/Brand'
import { Icon } from '../components/design-system/icon/Icon'
import { ContactButtons } from './ContactButtons'

export const landingContainer = { maxWidth: 1120 } as const

const keyboardFocus = { outline: '2px solid', outlineOffset: 3, outlineColor: 'primary.main' } as const

/** A link of the navigation: a part of the same page (#id) or another page of the site. */
export type NavLink = { href: string; label: string }

type LandingLayoutProps = {
  /** The product the page is about, beside the name of the service. */
  product?: string
  /** The parts of the page, in the header and in the footer. */
  links: NavLink[]
  /** Other pages of the site, only in the footer. */
  pages?: NavLink[]
  /** The articles of the site, in a column of their own in the footer. */
  articles?: NavLink[]
  contactUrl: string | null
  meetingUrl: string | null
  /** The last call of the page, in the footer: its heading, a sentence and the text of the WhatsApp button. */
  closing: { title: string; text: string; label?: string }
  /** Who provides what the page offers, in the last line. */
  note: string
  children: ReactNode
}
type LandingMenuProps = { links: readonly NavLink[] }

/** The site navigation and contact information around a public page. */
export function LandingLayout({ product, links, pages = [], articles = [], contactUrl, meetingUrl, closing, note, children }: LandingLayoutProps): ReactElement {
  const { t } = useTranslation()
  // The name of a product and the links of its page leave no room in the header for the button.
  const headerContactUrl = product ? null : contactUrl
  return (
    <>
      <GlobalStyles styles={({ shape: { borderRadius } }) => ({
        '@media (prefers-reduced-motion: no-preference)': { html: { scrollBehavior: 'smooth' } },
        // The page behind an open window does not scroll.
        'html:has(dialog[open])': { overflow: 'hidden' },
        // The buttons of the public pages are boxes with round corners, not pills as in the panel.
        'body .MuiButton-root': { borderRadius },
      })} />
      <Box component="header" data-landing-header sx={{
        bgcolor: 'background.paper', borderBottom: 1, borderColor: 'divider',
        position: { xs: 'relative', lg: 'static' }, zIndex: { xs: 2, lg: 'auto' },
      }}>
        <Container maxWidth={false} sx={{
          ...landingContainer, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          gap: { xs: 1, lg: 2 }, py: { xs: 1, lg: 1.5 },
        }}>
          <Box sx={{ display: 'flex', alignItems: 'center', minHeight: 44, mr: { xs: 'auto', lg: 0 } }}>
            <Brand product={product} />
          </Box>
          <Stack component="nav" aria-label={t('Main navigation')} direction="row" spacing={2.5}
            sx={{ display: { xs: 'none', lg: 'flex' } }}>
            {links.map(({ href, label }) => (
              <Link key={href} href={href} underline="hover" variant="body2" sx={{ py: 0.75 }}>{label}</Link>
            ))}
          </Stack>
          <Stack direction="row" spacing={{ xs: 0.75, lg: 1 }} sx={{ alignItems: 'center', flex: 'none' }}>
            <Button href="/app/" variant="outlined" sx={{
              minHeight: { xs: 44, lg: 40 }, px: { xs: 1.25, lg: 2 }, '&:focus-visible': keyboardFocus,
            }}>
              {t('Sign in')}
            </Button>
            {headerContactUrl && (
              <Button href={headerContactUrl} variant="contained" sx={{ display: { xs: 'none', xl: 'inline-flex' }, whiteSpace: 'nowrap', '&:focus-visible': keyboardFocus }}>
                {closing.label ?? t('Talk to the sales team')}
              </Button>
            )}
            <LandingMenu links={links} />
          </Stack>
        </Container>
      </Box>

      <Box component="main">{children}</Box>

      <Box component="footer" sx={{ bgcolor: 'background.raised' }}>
        <Container maxWidth={false} sx={{ ...landingContainer, pt: { xs: 5, md: 7 }, pb: 9 }}>
          <Box sx={{ display: 'grid', gap: { xs: 3, md: 4 }, gridTemplateColumns: articles.length > 0 ? { sm: '1fr 1fr', lg: '1.3fr 1fr 1.4fr 0.8fr' } : { md: '1.4fr 1fr 1fr' } }}>
            <Stack spacing={1.5} sx={{ alignItems: 'flex-start' }}>
              <Typography variant="heading" component="h2">{closing.title}</Typography>
              <Typography>{closing.text}</Typography>
              <ContactButtons whatsAppUrl={contactUrl} meetingUrl={meetingUrl} label={closing.label} />
            </Stack>
            <Stack component="nav" aria-label={t('Footer navigation')} spacing={1} sx={{ alignItems: 'flex-start' }}>
              <Typography variant="title" component="h2">{t('Explore')}</Typography>
              {[...links, ...pages].map(({ href, label }) => <Link key={href} href={href} underline="hover">{label}</Link>)}
            </Stack>
            {articles.length > 0 && (
              <Stack component="nav" aria-label={t('Questions about condominiums')} spacing={1} sx={{ alignItems: 'flex-start' }}>
                <Typography variant="title" component="h2">{t('Questions about condominiums')}</Typography>
                {articles.map(({ href, label }) => <Link key={href} href={href} underline="hover">{label}</Link>)}
              </Stack>
            )}
            {(contactUrl || meetingUrl) && (
              <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
                <Typography variant="title" component="h2">{t('Contact')}</Typography>
                {contactUrl && <Link href={contactUrl}>{t('Talk on WhatsApp')}</Link>}
                {meetingUrl && <Link href={meetingUrl}>{t('Schedule a meeting')}</Link>}
              </Stack>
            )}
          </Box>
          <Typography variant="body2" sx={{ mt: 4, pt: 2.5, borderTop: 1, borderColor: 'divider' }}>
            {note}
          </Typography>
        </Container>
      </Box>

      {contactUrl && (
        <IconButton href={contactUrl} aria-label={t('Talk on WhatsApp')}
          sx={{
            display: { xl: headerContactUrl ? 'none' : 'inline-flex' },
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
        listStyle: 'none', cursor: 'pointer', border: 1, borderColor: 'divider', borderRadius: 1,
        '&::-webkit-details-marker': { display: 'none' },
        '&:focus-visible': keyboardFocus,
        '@media (max-width: 359px)': { px: 1, '& > svg': { display: 'none' } },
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
