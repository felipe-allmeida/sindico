import { Permission } from '../../api/types'
import type { AppRoute } from '../../app/routing/route'
import { screen } from '../../app/routing/screen'

/** The address of this screen in the panel and its entry in the menu. */
export const route: AppRoute = {
  path: '/tickets',
  order: 20,
  page: screen(() => import('./TicketsPage'), 'TicketsPage'),
  menu: { group: 'service', label: (t, can) => (can(Permission.TicketsHandle) ? t('Requests') : t('My requests')), icon: 'MailOpen', permission: Permission.TicketsOpen },
}
