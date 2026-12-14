import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useCurrentUser } from '../app/session/me'
import { session } from '../app/session/session'
import { noPrint } from '../theme/theme'
import { ThemePicker } from '../components/design-system/theme-picker/ThemePicker'
import { Icon } from '../components/design-system/icon/Icon'
import { roleLabel } from '../lib/labels'
import { useSignOut } from './useSignOut'

/** The top of the panel: the building, the person and their role, the theme and the way out. */
export function LayoutHeader(): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const signOut = useSignOut()
  const client = useQueryClient()
  const navigate = useNavigate()

  function backToBuildings() {
    const back = session.backToAdmin()
    client.clear()
    navigate(back ? '/admin' : '/login', { replace: true })
  }

  return (
    <>
      {session.cameFromAdmin() && (
        <Box role="status" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 2, rowGap: 0.5, bgcolor: 'rail.main', color: 'rail.contrastText', px: { xs: 2, md: 4 }, py: 1, typography: 'caption', ...noPrint }}>
          <span>{t('You are in this building as administrator, with the powers of the manager.')}</span>
          <Button variant="outlined" color="inherit" size="small" onClick={backToBuildings} sx={{ minHeight: 36, bgcolor: 'transparent', borderColor: 'rail.soft', '&:hover': { bgcolor: 'rail.soft' } }}>
            {t('Back to buildings')}
          </Button>
        </Box>
      )}
      <Box component="header" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 2, rowGap: 0.5, borderBottom: 1, borderColor: 'divider', bgcolor: 'background.paper', px: { xs: 2, md: 4 }, py: 1.5, ...noPrint }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography component="b" variant="title" noWrap sx={{ display: 'block', lineHeight: 1.2 }}>{me.condoName}</Typography>
          <Typography component="span" variant="caption" sx={{ color: 'text.secondary' }}>{t('Condo panel')}</Typography>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, typography: 'caption' }}>
          <ThemePicker sx={{ display: { xs: 'none', md: 'inline-flex' } }} />
          <Box component="span" sx={{ textAlign: 'right', lineHeight: 1.2 }}>
            <Box component="b" sx={{ display: 'block', fontWeight: 600 }}>{me.name}</Box>
            <Box component="span" sx={{ color: 'text.secondary' }}>{roleLabel(me.role)}</Box>
          </Box>
          <Button variant="outlined" color="inherit" onClick={signOut} startIcon={<Icon name="Logout" size={16} />}
            sx={{ display: { xs: 'none', md: 'inline-flex' }, borderColor: 'divider', typography: 'caption', fontWeight: 600, '&:hover': { bgcolor: 'primary.soft' } }}>
            {t('Sign out')}
          </Button>
        </Box>
      </Box>
    </>
  )
}
