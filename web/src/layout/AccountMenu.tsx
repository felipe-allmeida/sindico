import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import { useColorScheme } from '@mui/material/styles'
import { useState, type KeyboardEvent, type ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useCurrentUser } from '../app/session/me'
import { Icon } from '../components/design-system/icon/Icon'
import { roleLabel } from '../lib/labels'
import { useSignOut } from './useSignOut'

type Mode = 'system' | 'light' | 'dark'
const modes: readonly Mode[] = ['system', 'light', 'dark']

const item = { minHeight: 44, gap: 1.25, typography: 'body2' } as const

/**
 * The person at the foot of the menu, which opens what is theirs: the account, the look of the site in a list of its own
 * beside it, and the way out. The look is kept out of sight until it is wanted.
 */
export function AccountMenu({ onPick }: { onPick?: () => void }): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const navigate = useNavigate()
  const signOut = useSignOut()
  const { mode, setMode } = useColorScheme()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const [looks, setLooks] = useState<HTMLElement | null>(null)
  const label: Record<Mode, string> = { system: t('System'), light: t('Light'), dark: t('Dark') }
  const current = (mode ?? 'system') as Mode
  const initials = me.name.split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]!.toUpperCase()).join('')

  function close() {
    setLooks(null)
    setAnchor(null)
  }

  function go(path: string) {
    close()
    onPick?.()
    navigate(path)
  }

  function pick(option: Mode) {
    setMode(option)
    close()
  }

  function openLooks(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'ArrowRight') setLooks(event.currentTarget)
  }

  return (
    <>
      <ButtonBase aria-haspopup="menu" aria-expanded={anchor !== null} onClick={(event) => setAnchor(event.currentTarget)} sx={{
        display: 'flex', alignItems: 'center', gap: 1.25, width: '100%', minHeight: 48, px: 1, borderRadius: 1, textAlign: 'left',
        typography: 'body2', color: 'rail.contrastText', '&:hover': { bgcolor: 'rail.soft' },
      }}>
        <Box component="span" aria-hidden sx={{ width: 32, height: 32, borderRadius: '50%', display: 'grid', placeItems: 'center', flex: 'none', bgcolor: 'primary.soft', color: 'primary.main', typography: 'caption', fontWeight: 700 }}>{initials}</Box>
        <Box component="span" sx={{ minWidth: 0, flex: 1, lineHeight: 1.25 }}>
          <Box component="b" sx={{ display: 'block', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{me.name}</Box>
          <Box component="span" sx={{ color: 'rail.muted', typography: 'caption' }}>{roleLabel(me.role)}</Box>
        </Box>
        <Icon name="Switch" size={18} />
      </ButtonBase>

      <Menu anchorEl={anchor} open={anchor !== null} onClose={close}
        anchorOrigin={{ vertical: 'top', horizontal: 'left' }} transformOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        slotProps={{ paper: { sx: { minWidth: 240, borderRadius: 1.5 } } }}>
        <Box component="li" role="presentation" sx={{ px: 2, pt: 0.5, pb: 1, minWidth: 0 }}>
          <Box component="b" sx={{ display: 'block', fontWeight: 600 }}>{me.name}</Box>
          <Box component="span" sx={{ display: 'block', typography: 'caption', color: 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis' }}>{me.email}</Box>
        </Box>
        <Box component="li" role="separator" sx={{ borderTop: 1, borderColor: 'divider', mb: 0.5 }} />
        <MenuItem onClick={() => go('/account')} sx={item}>
          <Icon name="Person" size={18} />{t('My account')}
        </MenuItem>
        <MenuItem aria-haspopup="menu" aria-expanded={looks !== null} onClick={(event) => setLooks(event.currentTarget)} onKeyDown={openLooks} sx={item}>
          <Icon name="Theme" size={18} />
          <Box component="span" sx={{ flex: 1 }}>{t('Appearance')}</Box>
          <Box component="span" sx={{ typography: 'caption', color: 'text.secondary' }}>{label[current]}</Box>
          <Icon name="Chevron" size={18} />
        </MenuItem>
        <Box component="li" role="separator" sx={{ borderTop: 1, borderColor: 'divider', my: 0.5 }} />
        <MenuItem onClick={() => { close(); signOut() }} sx={item}>
          <Icon name="Logout" size={18} />{t('Sign out')}
        </MenuItem>
      </Menu>

      {/* The look, in a list beside the item that opened it; Escape or the left arrow goes back to the first list. */}
      <Menu anchorEl={looks} open={looks !== null} onClose={() => setLooks(null)}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{ list: { 'aria-label': t('Appearance') }, paper: { sx: { minWidth: 180, borderRadius: 1.5 } } }}
        onKeyDown={(event) => { if (event.key === 'ArrowLeft') setLooks(null) }}>
        {modes.map((option) => (
          <MenuItem key={option} role="menuitemradio" aria-checked={option === current} selected={option === current} onClick={() => pick(option)} sx={item}>
            <Box component="span" sx={{ width: 18, display: 'grid', placeItems: 'center' }}>{option === current && <Icon name="Check" size={18} />}</Box>
            {label[option]}
          </MenuItem>
        ))}
      </Menu>
    </>
  )
}
