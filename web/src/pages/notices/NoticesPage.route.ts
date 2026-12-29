import { Permission } from '../../api/types'
import type { AppRoute } from '../../app/routing/route'
import { screen } from '../../app/routing/screen'

/** The address of this screen in the panel and its entry in the menu. */
export const route: AppRoute = {
  path: '/notices',
  order: 110,
  page: screen(() => import('./NoticesPage'), 'NoticesPage'),
  menu: { group: 'service', label: (t) => t('Notices'), icon: 'Bell', permission: Permission.BuildingRead },
}
