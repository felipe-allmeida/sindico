import Box from '@mui/material/Box'
import Container from '@mui/material/Container'
import Typography from '@mui/material/Typography'
import type { ReactElement, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Outlet } from 'react-router'
import { Brand } from '../components/design-system/brand/Brand'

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
          <Brand on="rail" />
          {action}
        </Container>
      </Box>
      <Box component="main" sx={{ flex: 1 }}>{children ?? <Outlet />}</Box>
      <Box component="footer" sx={{ py: 3, borderTop: 1, borderColor: 'divider' }}>
        <Container maxWidth="lg">
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('Gestao Inteligente is a service by Pampa Devs.')}</Typography>
        </Container>
      </Box>
    </Box>
  )
}
