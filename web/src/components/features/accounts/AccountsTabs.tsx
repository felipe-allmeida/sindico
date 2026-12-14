import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Permission } from '../../../api/types'
import { useCurrentUser } from '../../../app/session/me'

export type AccountsTab = 'flow' | 'entries' | 'import'

type AccountsTabsProps = {
  current: AccountsTab
}

/**
 * The parts of the accounts as tabs over a line, each one an address of its own so a link can open it: the cash flow,
 * the entries of a month and, for who records the accounts, the import of a statement.
 */
export function AccountsTabs({ current }: AccountsTabsProps): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const tabs = [
    { value: 'flow', label: t('Cash flow'), to: '/accounts' },
    { value: 'entries', label: t('Entries'), to: '/accounts?tab=entries' },
    ...(me.can(Permission.FinanceWrite) ? [{ value: 'import', label: t('Import statement'), to: '/accounts/import' }] : []),
  ]

  return (
    <Tabs aria-label={t('Screens of the accounts')} value={current} variant="scrollable" sx={{ borderBottom: 1, borderColor: 'divider' }}>
      {tabs.map((tab) => (
        <Tab key={tab.value} value={tab.value} label={tab.label} component={Link} to={tab.to}
          aria-current={tab.value === current ? 'page' : undefined} sx={{ textTransform: 'none' }} />
      ))}
    </Tabs>
  )
}
