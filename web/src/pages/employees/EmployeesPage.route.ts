import { Permission } from '../../api/types'
import type { AppRoute } from '../../app/routing/route'
import { screen } from '../../app/routing/screen'

/** The address of this screen in the panel and its entry in the menu. */
export const route: AppRoute = {
  path: '/employees',
  order: 210,
  page: screen(() => import('./EmployeesPage'), 'EmployeesPage'),
  menu: { group: 'management', label: (t) => t('Employees'), icon: 'Badge', permission: Permission.BuildingRead },
}
