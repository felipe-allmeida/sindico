import { Permission } from '../../api/types'
import type { AppRoute } from '../../app/routing/route'
import { screen } from '../../app/routing/screen'

/** The address of this screen in the panel and its entry in the menu. */
export const route: AppRoute = {
  path: '/units',
  order: 260,
  page: screen(() => import('./UnitsPage'), 'UnitsPage'),
  menu: { group: 'building', label: (t) => t('Units'), icon: 'Building', permission: Permission.UnitsRead },
}
