import Box from '@mui/material/Box'
import Container from '@mui/material/Container'
import Link from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import type { ReactElement, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Outlet } from 'react-router'

export type PublicLayoutProps = {
  /** The action at the end of the header, such as Sign in on the landing page. */
  action?: ReactNode
  /** The page. Under the router it is left out and the page of the address shows. */
  children?: ReactNode
}

/**
 * The frame of the pages anyone can open: the sign-in, the page not found and the landing page. The name of the service
 * on top leads to the landing page, and the footer says whose service it is.
 * @remarks It does not depend on the router: the landing page is drawn with it once, at build time, outside any router.
 */
export function PublicLayout({ action, children }: PublicLayoutProps): ReactElement {
  const { t } = useTranslation()
  return (
    <Box sx={{ minHeight: '100%', display: 'flex', flexDirection: 'column' }}>
      <Box component="header" sx={{ bgcolor: 'rail.main', color: 'rail.contrastText' }}>
        <Container maxWidth="lg" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, py: 2 }}>
          {/* The landing page lives outside the panel, so this is a plain link and not one of the router. */}
          <Link href="/" underline="none" variant="heading">{t('Sindico')}</Link>
          {action}
        </Container>
      </Box>
      <Box component="main" sx={{ flex: 1 }}>{children ?? <Outlet />}</Box>
      <Box component="footer" sx={{ py: 3, borderTop: 1, borderColor: 'divider' }}>
        <Container maxWidth="lg">
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('Sindico is a service by PampaDevs.')}</Typography>
        </Container>
      </Box>
    </Box>
  )
}
