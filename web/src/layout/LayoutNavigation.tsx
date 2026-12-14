import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Typography from '@mui/material/Typography'
import { useState, type ReactElement } from 'react'
import { NavLink } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useCurrentUser } from '../app/me'
import { isOn, routes, type AppRoute, type MenuEntry } from '../app/routes'
import { noPrint } from '../app/theme'
import { ThemePicker } from '../components/composed/ThemePicker'
import { LogoutIcon, MenuIcon } from '../components/icons'
import { roleLabel } from '../lib/labels'
import { useSignOut } from './useSignOut'

/** The phone bar shows three screen shortcuts alongside More. */
const onPhoneBar = 3

/** One entry of the menu: an icon over its name, a tall target for a thumb. */
const navItem = {
  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 0.5,
  minHeight: 58, minWidth: 0, flex: { xs: 1, md: 'none' }, borderRadius: 1.5, px: 0.5, py: 0.75,
  textAlign: 'center', typography: 'caption', fontWeight: 500, lineHeight: 1.2, color: 'inherit', textDecoration: 'none',
  opacity: 0.85, '&:hover': { bgcolor: 'rail.soft', opacity: 1 },
  '&.active': { bgcolor: 'primary.soft', color: 'primary.main', opacity: 1 },
} as const

type Entry = AppRoute & { menu: MenuEntry }

/** The menu, from routes.tsx: a rail on the side of a wide screen, and on a phone a bar at the bottom with the rest under More. */
export function LayoutNavigation(): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const signOut = useSignOut()
  const [open, setOpen] = useState(false)

  const entries = routes.filter((route): route is Entry =>
    route.menu !== undefined && isOn(route) && (route.menu.permission === null || me.can(route.menu.permission)))
  const shortcuts = entries.slice(0, onPhoneBar)
  const others = entries.slice(onPhoneBar)

  const link = ({ path, menu: { label, icon: Icon, end } }: Entry) => (
    <ButtonBase key={path} component={NavLink} to={path} end={end} onClick={() => setOpen(false)} sx={navItem}>
      <Icon width={22} height={22} />
      <Box component="span" sx={{ maxWidth: '100%' }}>{label(t, me.can)}</Box>
    </ButtonBase>
  )

  return (
    <Box component="aside" sx={{
      zIndex: 20, bgcolor: 'rail.main', color: 'rail.contrastText', ...noPrint,
      position: { xs: 'fixed', md: 'sticky' }, insetInline: { xs: 0 }, bottom: { xs: 0 }, top: { md: 0 },
      borderTop: { xs: 1, md: 0 }, borderColor: { xs: 'rail.soft' }, height: { md: '100vh' }, overflowY: { md: 'auto' }, py: { md: 1.5 },
    }}>
      <Box component="nav" aria-label={t('Screens')} sx={{ position: 'relative', display: 'flex', flexDirection: { md: 'column' }, gap: 0.5, px: { xs: 0.75, md: 1 }, py: { xs: 0.5, md: 0 } }}>
        {shortcuts.map(link)}
        <ButtonBase aria-expanded={open} aria-controls="more-navigation" onClick={() => setOpen(!open)}
          sx={{ ...navItem, display: { md: 'none' }, ...(open && { bgcolor: 'rail.soft', opacity: 1 }) }}>
          <MenuIcon width={22} height={22} />
          {t('More')}
        </ButtonBase>
        <Box id="more-navigation" sx={{
          display: { xs: open ? 'grid' : 'none', md: 'contents' },
          position: { xs: 'absolute' }, insetInline: { xs: 0 }, bottom: { xs: '100%' }, maxHeight: { xs: '75dvh' },
          gridTemplateColumns: { xs: 'repeat(3, minmax(0, 1fr))' }, gap: 0.5, overflowY: { xs: 'auto' },
          borderRadius: 2, borderBottomLeftRadius: 0, borderBottomRightRadius: 0, borderTop: { xs: 1 }, borderColor: { xs: 'rail.soft' }, bgcolor: { xs: 'rail.main' }, p: { xs: 1.5 },
        }}>
          <Typography variant="body2" sx={{ gridColumn: 'span 3', borderBottom: 1, borderColor: 'rail.soft', px: 1, pb: 1.5, lineHeight: 1.25, display: { md: 'none' } }}>
            <Box component="b" sx={{ display: 'block', fontWeight: 600 }}>{me.name}</Box>
            <Box component="span" sx={{ opacity: 0.85 }}>{roleLabel(me.role)}</Box>
          </Typography>
          {others.map(link)}
          <Box sx={{ gridColumn: 'span 3', display: { xs: 'flex', md: 'none' }, alignItems: 'center', justifyContent: 'space-between', gap: 1.5, px: 1, py: 0.5 }}>
            <Typography component="span" variant="body2" sx={{ fontWeight: 600 }}>{t('Theme')}</Typography>
            <ThemePicker />
          </Box>
          <ButtonBase onClick={signOut} sx={{ ...navItem, display: { md: 'none' } }}>
            <LogoutIcon width={22} height={22} />
            <Box component="span" sx={{ maxWidth: '100%' }}>{t('Sign out')}</Box>
          </ButtonBase>
        </Box>
      </Box>
    </Box>
  )
}
