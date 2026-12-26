import { Permission } from '../../api/types'
import type { AppRoute } from '../../app/routing/route'
import { screen } from '../../app/routing/screen'

/** The address of this screen in the panel and its entry in the menu. */
export const route: AppRoute = {
  path: '/audit',
  order: 300,
  page: screen(() => import('./AuditPage'), 'AuditPage'),
  menu: { group: 'control', label: (t) => t('Audit'), icon: 'Shield', permission: Permission.AuditRead },
}
