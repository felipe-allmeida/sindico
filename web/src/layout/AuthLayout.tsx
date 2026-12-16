import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import type { Theme } from '@mui/material/styles'
import useMediaQuery from '@mui/material/useMediaQuery'
import type { ReactElement, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Outlet } from 'react-router'
import { Tips, type Tip } from '../components/design-system/tips/Tips'
import { BuildingsArt } from './BuildingsArt'

export type AuthLayoutProps = {
  /** The tips shown over the drawing. */
  tips: Tip[]
  /** The page. Under the router it is left out and the page of the address shows. */
  children?: ReactNode
}

/**
 * The frame of the sign-in: the form on the paper, with the name of the service on top and whose service it is at the
 * foot, beside a drawing of buildings with tips about the panel. From a tablet up the form takes a little under half
 * of the width and the drawing the rest; on a phone the drawing is a band on top, with the tip alone.
 */
export function AuthLayout({ tips, children }: AuthLayoutProps): ReactElement {
  const { t } = useTranslation()
  const wide = useMediaQuery((theme: Theme) => theme.breakpoints.up('md'), { noSsr: true })
  return (
    <Box sx={{ minHeight: '100%', display: 'flex', flexDirection: { xs: 'column', md: 'row' }, bgcolor: 'background.paper' }}>
      {/* On a tablet 45% would squeeze the form, so the column keeps room for it and the drawing gives way. */}
      <Box sx={{ flex: { xs: 1, md: '0 0 45%' }, minWidth: { md: 420 }, display: 'flex', flexDirection: 'column', px: { xs: 2.5, md: 4, lg: 6 }, py: { xs: 2.5, md: 4 } }}>
        <Box component="header">
          {/* The landing page lives outside the panel, so this is a plain link and not one of the router. */}
          <Link href="/" underline="none" variant="heading" sx={{ color: 'primary.main' }}>{t('Sindico')}</Link>
        </Box>
        <Box component="main" sx={{ flex: 1, display: 'flex', alignItems: { xs: 'flex-start', md: 'center' }, justifyContent: 'center', py: { xs: 1, md: 4 } }}>
          <Box sx={{ width: '100%', maxWidth: 380 }}>{children ?? <Outlet />}</Box>
        </Box>
        <Box component="footer">
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>{t('Sindico is a service by PampaDevs.')}</Typography>
        </Box>
      </Box>
      <Box sx={{
        position: 'relative', overflow: 'hidden', order: { xs: -1, md: 0 }, flex: { xs: 'none', md: 1 }, minHeight: 170,
        display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', bgcolor: 'rail.main', color: 'rail.contrastText',
      }}>
        <BuildingsArt />
        {/* The foot of the drawing fades into the panel, so the tip over it reads in both schemes; the band of a phone is nearly all tip. */}
        <Box sx={{
          position: 'absolute', inset: 0,
          background: {
            xs: 'linear-gradient(180deg, transparent, var(--mui-palette-rail-main) 70%)',
            md: 'linear-gradient(180deg, transparent 35%, var(--mui-palette-rail-main))',
          },
        }} />
        <Box sx={{ position: 'relative', p: { xs: 2.5, md: 6 } }}>
          <Tips tips={tips} compact={!wide} />
        </Box>
      </Box>
    </Box>
  )
}
