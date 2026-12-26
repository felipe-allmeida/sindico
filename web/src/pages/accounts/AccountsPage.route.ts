import { Permission } from '../../api/types'
import type { AppRoute } from '../../app/routing/route'
import { screen } from '../../app/routing/screen'

/** The address of this screen in the panel and its entry in the menu. */
export const route: AppRoute = {
  path: '/accounts',
  order: 100,
  page: screen(() => import('./AccountsPage'), 'AccountsPage'),
  feature: 'accounts',
  menu: { group: 'management', label: (t) => t('Accounts'), icon: 'Wallet', permission: Permission.FinanceRead },
}
