import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Drawer from '@mui/material/Drawer'
import Typography from '@mui/material/Typography'
import { useState, type ReactElement } from 'react'
import { NavLink, useLocation } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Permission } from '../api/types'
import { useCurrentUser } from '../app/session/me'
import { isOn, menuGroupLabel, menuGroups, routes, type AppRoute, type MenuEntry, type MenuGroup } from '../app/routing/routes'
import { noPrint } from '../theme/theme'
import { ThemePicker } from '../components/design-system/theme-picker/ThemePicker'
import { Icon } from '../components/design-system/icon/Icon'
import { roleLabel } from '../lib/labels'
import { CondoSwitch } from './CondoSwitch'
import { useMenuCounts, type MenuCount } from './useMenuCounts'
import { useSignOut } from './useSignOut'

type Entry = AppRoute & { menu: MenuEntry }

/** The screens a phone keeps in its bottom bar, by who uses it: the team runs the money, a resident books. */
const teamShortcuts = ['/', '/tickets', '/accounts']
const residentShortcuts = ['/', '/tickets', '/reservations']

/** An entry of the menu as a row: its name and, at the end, what waits in it. */
const row = {
  display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, width: '100%', minHeight: 40, px: 1, borderRadius: 1,
  typography: 'body2', color: 'rail.contrastText', textDecoration: 'none', textAlign: 'left',
  '&:hover': { bgcolor: 'rail.soft' }, '&.active': { bgcolor: 'rail.soft', fontWeight: 600 },
} as const

/** The name of a part of the menu, small and quiet above its entries. */
const groupName = { typography: 'caption', fontWeight: 600, color: 'rail.muted', px: 1, pt: 1.5, pb: 0.25 } as const

/** The number beside an entry: red when something in it is late. */
function Count({ value }: { value?: MenuCount }): ReactElement | null {
  if (!value) return null
  return (
    <Box component="span" sx={{
      typography: 'caption', fontWeight: 600, lineHeight: 1.6, px: 0.875, borderRadius: 999, flex: 'none',
      bgcolor: value.hot ? 'error.soft' : 'background.raised', color: value.hot ? 'error.main' : 'text.secondary',
    }}>{value.count}</Box>
  )
}

/** Every entry the person may open, by part of the menu; the home screen comes first, outside the parts. */
function useEntries() {
  const me = useCurrentUser()
  const entries = routes.filter((route): route is Entry =>
    route.menu !== undefined && isOn(route) && (route.menu.permission === null || me.can(route.menu.permission)))
  const top = entries.filter((entry) => !entry.menu.group)
  const groups = menuGroups
    .map((group) => ({ group, entries: entries.filter((entry) => entry.menu.group === group) }))
    .filter((part) => part.entries.length > 0)
  return { entries, top, groups }
}

/** The parts of the menu with their entries; a resident sees one plain list, since their menu is short. */
function MenuList({ onPick }: { onPick?: () => void }): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const counts = useMenuCounts()
  const { top, groups } = useEntries()
  const team = me.can(Permission.TicketsHandle)

  const link = ({ path, menu: { label, end } }: Entry) => (
    <ButtonBase key={path} component={NavLink} to={path} end={end} onClick={onPick} sx={row}>
      <span>{label(t, me.can)}</span>
      <Count value={counts[path]} />
    </ButtonBase>
  )

  return (
    <Box sx={{ display: 'grid', gap: 0.25 }}>
      {top.map(link)}
      {groups.map(({ group, entries }) => (
        <Box key={group} sx={{ display: 'grid', gap: 0.25 }}>
          {team && <Typography component="span" sx={groupName}>{menuGroupLabel(t, group as MenuGroup)}</Typography>}
          {entries.map(link)}
        </Box>
      ))}
    </Box>
  )
}

/** The person: a button to their account, with the initials and the role. */
function Person({ onPick }: { onPick?: () => void }): ReactElement {
  const me = useCurrentUser()
  const initials = me.name.split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]!.toUpperCase()).join('')
  return (
    <ButtonBase component={NavLink} to="/account" onClick={onPick} sx={{ ...row, justifyContent: 'flex-start', gap: 1.25, minHeight: 48 }}>
      <Box component="span" aria-hidden sx={{ width: 32, height: 32, borderRadius: '50%', display: 'grid', placeItems: 'center', flex: 'none', bgcolor: 'primary.soft', color: 'primary.main', typography: 'caption', fontWeight: 700 }}>{initials}</Box>
      <Box component="span" sx={{ minWidth: 0, lineHeight: 1.25 }}>
        <Box component="b" sx={{ display: 'block', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{me.name}</Box>
        <Box component="span" sx={{ color: 'rail.muted', typography: 'caption' }}>{roleLabel(me.role)}</Box>
      </Box>
    </ButtonBase>
  )
}

/**
 * The menu, from routes.tsx. On a wide screen it is a column on the side: the building, the screens by part with what waits
 * in each, and the person at the foot. On a phone it is a bar at the bottom with three screens and More, which opens the
 * whole menu from below and closes on a tap outside it or on Escape.
 */
export function LayoutNavigation(): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const signOut = useSignOut()
  const counts = useMenuCounts()
  const { pathname } = useLocation()
  const { entries } = useEntries()
  const [open, setOpen] = useState(false)

  const wanted = me.can(Permission.TicketsHandle) ? teamShortcuts : residentShortcuts
  const shortcuts = [...entries.filter((entry) => wanted.includes(entry.path)), ...entries.filter((entry) => !wanted.includes(entry.path))].slice(0, 3)
  const inBar = shortcuts.some((entry) => (entry.menu.end ? pathname === entry.path : pathname.startsWith(entry.path) && entry.path !== '/'))
    || pathname === '/'
  const elsewhere = Object.entries(counts).filter(([path]) => !shortcuts.some((entry) => entry.path === path))
  const moreCount = elsewhere.length > 0
    ? { count: elsewhere.reduce((sum, [, value]) => sum + value.count, 0), hot: elsewhere.some(([, value]) => value.hot) }
    : undefined

  const close = () => setOpen(false)
  const tab = {
    display: 'grid', placeItems: 'center', alignContent: 'center', gap: 0.25, minHeight: 52, borderRadius: 1.5, position: 'relative',
    typography: 'caption', fontWeight: 600, color: 'rail.muted', textDecoration: 'none',
    '&.active, &[aria-current="page"]': { bgcolor: 'rail.soft', color: 'rail.contrastText' },
  } as const

  return (
    <>
      {/* Wide screens: the column on the side. */}
      <Box component="aside" sx={{
        display: { xs: 'none', md: 'flex' }, flexDirection: 'column', gap: 0.5, position: 'sticky', top: 0, height: '100vh', overflowY: 'auto',
        bgcolor: 'rail.main', color: 'rail.contrastText', borderRight: 1, borderColor: 'rail.line', px: 1.25, py: 1.75, ...noPrint,
      }}>
        <Box sx={{ px: 0.5, pb: 1 }}><CondoSwitch /></Box>
        <Box component="nav" aria-label={t('Screens')}><MenuList /></Box>
        <Box sx={{ mt: 'auto', pt: 1.25, borderTop: 1, borderColor: 'rail.line', display: 'grid', gap: 1 }}>
          <Person />
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, px: 1 }}>
            <ThemePicker />
            <ButtonBase onClick={signOut} sx={{ ...row, width: 'auto', gap: 0.75, color: 'rail.muted' }}>
              <Icon name="Logout" size={16} />{t('Sign out')}
            </ButtonBase>
          </Box>
        </Box>
      </Box>

      {/* Phones: three screens and More at the bottom. */}
      <Box component="nav" aria-label={t('Shortcuts')} sx={{
        display: { xs: 'grid', md: 'none' }, gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 0.5, position: 'fixed', insetInline: 0, bottom: 0, zIndex: 20,
        bgcolor: 'rail.main', borderTop: 1, borderColor: 'rail.line', px: 0.75, pt: 0.75, pb: 1, ...noPrint,
      }}>
        {shortcuts.map(({ path, menu: { label, icon, end } }) => (
          <ButtonBase key={path} component={NavLink} to={path} end={end} sx={tab}>
            <Icon name={icon} size={20} />
            <span>{label(t, me.can)}</span>
            <Box component="span" sx={{ position: 'absolute', top: 2, right: '14%' }}><Count value={counts[path]} /></Box>
          </ButtonBase>
        ))}
        <ButtonBase aria-haspopup="dialog" aria-expanded={open} aria-current={!inBar ? 'page' : undefined} onClick={() => setOpen(true)} sx={tab}>
          <Icon name="Menu" size={20} />
          <span>{t('More')}</span>
          <Box component="span" sx={{ position: 'absolute', top: 2, right: '14%' }}><Count value={moreCount} /></Box>
        </ButtonBase>
      </Box>
      <Drawer anchor="bottom" open={open} onClose={close}
        slotProps={{ paper: { role: 'dialog', 'aria-label': t('Menu'), sx: { bgcolor: 'rail.main', color: 'rail.contrastText', borderTopLeftRadius: 2, borderTopRightRadius: 2, maxHeight: '80dvh', px: 1.5, pt: 1, pb: 2.5 } } }}>
        <Box aria-hidden sx={{ width: 44, height: 5, borderRadius: 999, bgcolor: 'rail.line', mx: 'auto', mb: 1 }} />
        <MenuList onPick={close} />
        <Typography component="span" sx={groupName}>{t('Account')}</Typography>
        <Person onPick={close} />
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5, px: 1, pt: 1 }}>
          <ThemePicker />
          <ButtonBase onClick={signOut} sx={{ ...row, width: 'auto', gap: 0.75 }}>
            <Icon name="Logout" size={16} />{t('Sign out')}
          </ButtonBase>
        </Box>
      </Drawer>
    </>
  )
}
