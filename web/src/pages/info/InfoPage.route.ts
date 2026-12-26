import { Permission } from '../../api/types'
import type { AppRoute } from '../../app/routing/route'
import { screen } from '../../app/routing/screen'

/** The address of this screen in the panel and its entry in the menu. */
export const route: AppRoute = {
  path: '/info',
  order: 220,
  page: screen(() => import('./InfoPage'), 'InfoPage'),
  menu: { group: 'building', label: (t) => t('Information'), icon: 'Info', permission: Permission.BuildingRead },
}
