import { Permission } from '../../api/types'
import type { AppRoute } from '../../app/routing/route'
import { screen } from '../../app/routing/screen'

/** The address of this screen in the panel and its entry in the menu. */
export const route: AppRoute = {
  path: '/polls',
  order: 120,
  page: screen(() => import('./PollsPage'), 'PollsPage'),
  menu: { group: 'service', label: (t) => t('Polls'), icon: 'Poll', permission: Permission.BuildingRead },
}
