import Box from '@mui/material/Box'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { NavLink } from 'react-router'
import { Permission } from '../../../api/types'
import { useCurrentUser } from '../../../app/session/me'
import { chipSx } from './chips'

/** The screens of the accounts, one beside the other, with the one that is open marked. */
export function FinanceLinks(): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const links = [
    { to: '/accounts/panel', label: t('Panel'), show: true },
    { to: '/accounts/summary', label: t('Summary of the month'), show: true },
    { to: '/accounts', label: t('Entries'), show: true },
    { to: '/accounts/import', label: t('Import statement'), show: me.can(Permission.FinanceWrite) },
  ]
  return (
    <Box component="nav" aria-label={t('Screens of the accounts')} sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
      {links.filter((link) => link.show).map((link) => (
        <Box key={link.to} component={NavLink} to={link.to} end sx={chipSx}>{link.label}</Box>
      ))}
    </Box>
  )
}
