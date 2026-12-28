import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import type { ReactElement } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { NavLink, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useCurrentUser } from '../app/session/me'
import { session } from '../app/session/session'
import { noPrint } from '../theme/theme'
import { CondoSwitch } from './CondoSwitch'
import { usePublishedHeight } from './usePublishedHeight'

/**
 * The top of the panel. On a phone it is the bar with the building, which opens the list of buildings and the account, and
 * the initials of the person. On a wide screen the column on the side carries all of it, so only the notice of an
 * administrator inside a building stays here.
 */
export function LayoutHeader(): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const client = useQueryClient()
  const navigate = useNavigate()
  const bar = usePublishedHeight('--panel-top')
  const initials = me.name.split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]!.toUpperCase()).join('')

  function backToBuildings() {
    const back = session.backToAdmin()
    client.clear()
    navigate(back ? '/admin' : '/login', { replace: true })
  }

  return (
    <>
      {session.cameFromAdmin() && (
        <Box role="status" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 2, rowGap: 0.5, bgcolor: 'warning.soft', color: 'text.primary', px: { xs: 2, md: 3 }, py: 1, typography: 'caption', ...noPrint }}>
          <span>{t('You are in this building as administrator, with the powers of the manager.')}</span>
          <Button variant="outlined" color="inherit" size="small" onClick={backToBuildings}>{t('Back to the condominiums')}</Button>
        </Box>
      )}
      <Box component="header" ref={bar} sx={{
        display: { xs: 'flex', md: 'none' }, alignItems: 'center', justifyContent: 'space-between', gap: 1.5, position: 'sticky', top: 0, zIndex: 10,
        bgcolor: 'rail.main', color: 'rail.contrastText', borderBottom: 1, borderColor: 'rail.line', px: 1.75, py: 1, ...noPrint,
      }}>
        <Box sx={{ minWidth: 0, flex: '0 1 auto', maxWidth: '70%' }}><CondoSwitch /></Box>
        <ButtonBase component={NavLink} to="/account" aria-label={t('My account')} sx={{
          width: 36, height: 36, borderRadius: '50%', flex: 'none', bgcolor: 'primary.soft', color: 'primary.main', typography: 'caption', fontWeight: 700,
        }}>{initials}</ButtonBase>
      </Box>
    </>
  )
}
