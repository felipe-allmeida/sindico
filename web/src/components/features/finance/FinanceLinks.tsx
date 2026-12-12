import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { NavLink } from 'react-router'
import { Permission } from '../../../api/types'
import { useCurrentUser } from '../../../app/me'
import { cx } from '../../../lib/cx'
import { chip, chipOff, chipOn } from './chips'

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
    <nav aria-label={t('Screens of the accounts')} className="flex flex-wrap gap-2">
      {links.filter((link) => link.show).map((link) => (
        <NavLink key={link.to} to={link.to} end className={({ isActive }) => cx(chip, isActive ? chipOn : chipOff)}>{link.label}</NavLink>
      ))}
    </nav>
  )
}
