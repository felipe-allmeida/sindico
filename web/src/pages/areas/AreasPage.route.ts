import { Permission } from '../../api/types'
import type { AppRoute } from '../../app/routing/route'
import { screen } from '../../app/routing/screen'

/** The address of this screen in the panel and its entry in the menu. */
export const route: AppRoute = {
  path: '/areas',
  order: 230,
  page: screen(() => import('./AreasPage'), 'AreasPage'),
  menu: { group: 'building', label: (t) => t('Common areas'), icon: 'Kiosk', permission: Permission.BuildingRead },
}
