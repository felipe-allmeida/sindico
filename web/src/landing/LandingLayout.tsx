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
import { legalPaths } from '../legal/paths'
import { ContactButtons } from './ContactButtons'
import { waveBox } from './wave/styles'
import { Wave } from './wave/Wave'

export const landingContainer = { maxWidth: 'clamp(1240px, 74vw, 1560px)' } as const

/** A screen wide enough for the page to grow its titles with its width. */
export const landingWideScreen = '@media (min-width: 1680px)'
/** The height of the header, which the opening of a page goes under. */
export const landingHeaderHeight = { xs: 61, lg: 69 } as const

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
/** A list of links in the footer. */
const footerLinks = { display: 'grid', rowGap: 1.25, justifyItems: 'start', mt: 2, '& a': { color: 'rail.muted', '&:hover': { color: 'rail.contrastText' } } } as const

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
        // The public pages wear the blue of Pampa Devs, and its black in the dark band between two parts and in the footer; the panel keeps its own.
        'html:root': {
          '--mui-palette-primary-main': 'var(--mui-palette-accent-blue-main)', '--mui-palette-primary-mainChannel': '60 94 254',
          '--mui-palette-primary-dark': 'var(--mui-palette-accent-violet-main)',
          '--mui-palette-primary-soft': 'color-mix(in srgb, var(--mui-palette-accent-blue-main) 12%, white)',
          '--mui-palette-rail-main': 'var(--mui-palette-accent-black-main)', '--mui-palette-rail-line': 'var(--mui-palette-accent-black-glow)',
          '--mui-palette-rail-soft': 'color-mix(in srgb, var(--mui-palette-accent-blue-main) 40%, var(--mui-palette-accent-black-main))',
          '--mui-palette-rail-muted': 'color-mix(in srgb, white 66%, var(--mui-palette-accent-black-main))', '--mui-palette-rail-contrastText': 'white',
        },
        // The page behind an open window does not scroll.
        'html:has(dialog[open])': { overflow: 'hidden' },
        // The buttons of the public pages are boxes with round corners, not pills as in the panel.
        'body .MuiButton-root': { borderRadius },
      })} />
      <Box component="header" data-landing-header sx={{
        bgcolor: 'background.paper', borderBottom: 1, borderColor: 'divider',
        position: 'relative', zIndex: 2, height: { xs: landingHeaderHeight.xs, lg: landingHeaderHeight.lg },
        // Over the opening, its wave shows through.
        '&:has(+ main > [data-landing-opening])': { bgcolor: 'transparent', borderColor: 'transparent' },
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
              minHeight: { xs: 44, lg: 40 }, px: { xs: 1.25, lg: 2 }, bgcolor: 'background.paper', '&:focus-visible': keyboardFocus,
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

      <Box component="footer" sx={{ bgcolor: 'rail.main' }}>
        <Box sx={{ ...waveBox, bgcolor: 'background.paper', borderTop: 1, borderColor: 'divider' }}>
          <Wave name="closing" />
          <Container maxWidth={false} sx={{ ...landingContainer, pt: { xs: 7, md: 12 }, pb: { xs: 16, md: 12 } }}>
            <Stack spacing={2.5} sx={{ alignItems: 'flex-start', maxWidth: { md: '55%' } }}>
              <Typography variant="headline" component="h2" sx={{ typography: { md: 'display' }, '&&': { fontWeight: 500 } }}>{closing.title}</Typography>
              <Typography>{closing.text}</Typography>
              <ContactButtons whatsAppUrl={contactUrl} meetingUrl={meetingUrl} label={closing.label} />
            </Stack>
          </Container>
        </Box>
        <Container maxWidth={false} sx={{ ...landingContainer, pt: { xs: 5, md: 7 }, pb: { xs: 11, md: 5 }, color: 'rail.contrastText' }}>
          {/* Four equal columns; the links take the two in the middle, with the same gap, so everything stays on one grid. */}
          <Box sx={{ display: 'grid', columnGap: 4, rowGap: 5, gridTemplateColumns: { md: 'repeat(4, minmax(0, 1fr))' } }}>
            <Box><Brand on="rail" /></Box>
            <Box component="nav" aria-label={t('Footer navigation')} sx={articles.length > 0 ? undefined : { gridColumn: { md: 'span 2' } }}>
              <Typography variant="title" component="h2">{t('Explore')}</Typography>
              <Box sx={{ ...footerLinks, columnGap: 4, gridTemplateColumns: articles.length > 0 ? { xs: 'repeat(2, minmax(0, 1fr))', md: '1fr' } : 'repeat(2, minmax(0, 1fr))' }}>
                {[...links, ...pages].map(({ href, label }) => <Link key={href} href={href} underline="hover">{label}</Link>)}
              </Box>
            </Box>
            {articles.length > 0 && (
              <Box component="nav" aria-label={t('Articles')}>
                <Typography variant="title" component="h2">{t('Articles')}</Typography>
                <Box sx={footerLinks}>
                  {articles.map(({ href, label }) => <Link key={href} href={href} underline="hover">{label}</Link>)}
                </Box>
              </Box>
            )}
            {(contactUrl || meetingUrl) && (
              <Box>
                <Typography variant="title" component="h2">{t('Contact')}</Typography>
                <Box sx={footerLinks}>
                  {contactUrl && <Link href={contactUrl} underline="hover">{t('Talk on WhatsApp')}</Link>}
                  {meetingUrl && <Link href={meetingUrl} underline="hover">{t('Schedule a meeting')}</Link>}
                </Box>
              </Box>
            )}
          </Box>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={{ xs: 1.5, md: 3 }}
            sx={{ mt: { xs: 5, md: 7 }, pt: 2.5, borderTop: 1, borderColor: 'rail.line', color: 'rail.muted', justifyContent: 'space-between' }}>
            <Typography variant="body2">{note}</Typography>
            <Stack component="nav" aria-label={t('Legal')} direction="row" spacing={2.5}
              sx={{ flex: 'none', typography: 'body2', '& a': { color: 'rail.muted', '&:hover': { color: 'rail.contrastText' } } }}>
              <Link href={legalPaths.privacy} underline="hover">{t('Privacy policy')}</Link>
              <Link href={legalPaths.terms} underline="hover">{t('Terms of service')}</Link>
            </Stack>
          </Stack>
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
      '&[open] > summary': { bgcolor: 'primary.soft', color: 'primary.dark' },
    }}>
      <Box component="summary" aria-controls="landing-mobile-navigation" sx={{
        display: 'flex', alignItems: 'center', gap: 0.75, minHeight: 44, px: 1.5,
        listStyle: 'none', cursor: 'pointer', border: 1, borderColor: 'divider', borderRadius: 1, bgcolor: 'background.paper',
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
              '&:hover': { bgcolor: 'primary.soft', color: 'primary.dark' },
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
