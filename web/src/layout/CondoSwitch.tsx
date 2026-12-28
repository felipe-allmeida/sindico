import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Typography from '@mui/material/Typography'
import { useQueryClient } from '@tanstack/react-query'
import { useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { errorMessage } from '../api/client'
import { Permission } from '../api/types'
import { useCurrentUser } from '../app/session/me'
import { session } from '../app/session/session'
import { ErrorNote } from '../components/design-system/error-note/ErrorNote'
import { Icon } from '../components/design-system/icon/Icon'
import { roleLabel } from '../lib/labels'
import { useGoToCondo } from './useGoToCondo'

/**
 * The building at the top of the menu, which opens a list like the workspaces of other tools: the buildings of the person, to
 * go from one to another, their account and, for an administrator inside a building, the way back to all buildings.
 */
export function CondoSwitch(): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const navigate = useNavigate()
  const client = useQueryClient()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const admin = session.cameFromAdmin()
  const { condos, go: goToCondo, isPending, error } = useGoToCondo()

  function go(path: string) {
    setAnchor(null)
    navigate(path)
  }

  function backToBuildings() {
    setAnchor(null)
    const back = session.backToAdmin()
    client.clear()
    navigate(back ? '/admin' : '/login', { replace: true })
  }

  return (
    <>
      <ButtonBase aria-haspopup="menu" aria-expanded={anchor !== null} onClick={(event) => setAnchor(event.currentTarget)} sx={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, width: '100%', minHeight: 48, px: 1.5, py: 1, borderRadius: 1,
        border: 1, borderColor: 'rail.line', color: 'rail.contrastText', textAlign: 'left', '&:hover': { bgcolor: 'rail.soft' },
      }}>
        <Box component="span" sx={{ minWidth: 0 }}>
          <Typography component="b" variant="title" noWrap sx={{ display: 'block', lineHeight: 1.25 }}>{me.condoName}</Typography>
          <Typography component="span" variant="caption" noWrap sx={{ display: 'block', color: 'rail.muted' }}>{roleLabel(me.role)}</Typography>
        </Box>
        <Icon name="Switch" size={18} />
      </ButtonBase>
      <Menu anchorEl={anchor} open={anchor !== null} onClose={() => setAnchor(null)} slotProps={{ paper: { sx: { minWidth: 260, borderRadius: 1.5 } } }}>
        <Typography component="li" variant="caption" sx={{ px: 2, pt: 0.5, pb: 0.25, color: 'text.secondary', fontWeight: 600 }}>{t('Buildings')}</Typography>
        {condos.map(({ id, name, role }) => {
          const current = id === me.condoId
          return (
            <MenuItem key={id} selected={current} disabled={isPending} onClick={() => (current ? go('/') : goToCondo(id))} sx={{ minHeight: 48, justifyContent: 'space-between', gap: 2 }}>
              <Box component="span" sx={{ minWidth: 0 }}>
                <Box component="b" sx={{ display: 'block', fontWeight: 600 }}>{name}</Box>
                <Box component="span" sx={{ typography: 'caption', color: 'text.secondary' }}>{roleLabel(role)}</Box>
              </Box>
              {current && <Box component="span" sx={{ typography: 'caption', fontWeight: 600, color: 'text.secondary', border: 1, borderColor: 'divider', borderRadius: 999, px: 1 }}>{t('Current')}</Box>}
            </MenuItem>
          )
        })}
        {error && <Box component="li" role="presentation" sx={{ px: 2, py: 1 }}><ErrorNote>{errorMessage(error)}</ErrorNote></Box>}
        {admin && <MenuItem onClick={backToBuildings} sx={{ minHeight: 44 }}>{t('Back to the condominiums')}</MenuItem>}
        <Box component="li" role="separator" sx={{ borderTop: 1, borderColor: 'divider', my: 0.5 }} />
        {me.can(Permission.UnitsWrite) && (
          <MenuItem onClick={() => go('/building')} sx={{ minHeight: 48 }}>
            <Box component="span">
              <Box component="b" sx={{ display: 'block', fontWeight: 600 }}>{t('Building details')}</Box>
              <Box component="span" sx={{ typography: 'caption', color: 'text.secondary' }}>{t('Condos, towers or blocks')}</Box>
            </Box>
          </MenuItem>
        )}
        <MenuItem onClick={() => go('/account')} sx={{ minHeight: 48 }}>
          <Box component="span">
            <Box component="b" sx={{ display: 'block', fontWeight: 600 }}>{t('My account')}</Box>
            <Box component="span" sx={{ typography: 'caption', color: 'text.secondary' }}>{t('Name, theme and how I sign in')}</Box>
          </Box>
        </MenuItem>
      </Menu>
    </>
  )
}
