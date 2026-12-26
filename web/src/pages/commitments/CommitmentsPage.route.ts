import { Permission } from '../../api/types'
import type { AppRoute } from '../../app/routing/route'
import { screen } from '../../app/routing/screen'

/** The address of this screen in the panel and its entry in the menu. */
export const route: AppRoute = {
  path: '/commitments',
  order: 60,
  page: screen(() => import('./CommitmentsPage'), 'CommitmentsPage'),
  menu: { group: 'management', label: (t) => t('Commitments'), icon: 'Checklist', permission: Permission.ServiceRead },
}
