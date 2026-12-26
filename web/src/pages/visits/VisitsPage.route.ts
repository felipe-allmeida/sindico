import { Permission } from '../../api/types'
import type { AppRoute } from '../../app/routing/route'
import { screen } from '../../app/routing/screen'

/** The address of this screen in the panel and its entry in the menu. */
export const route: AppRoute = {
  path: '/visits',
  order: 180,
  page: screen(() => import('./VisitsPage'), 'VisitsPage'),
  feature: 'visits',
  menu: { group: 'management', label: (t) => t('Visits'), icon: 'Pin', permission: Permission.ServiceRead },
}
