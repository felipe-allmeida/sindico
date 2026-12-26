import { Permission } from '../../api/types'
import type { AppRoute } from '../../app/routing/route'
import { screen } from '../../app/routing/screen'

/** The address of this screen in the panel and its entry in the menu. */
export const route: AppRoute = {
  path: '/people',
  order: 290,
  page: screen(() => import('./PeoplePage'), 'PeoplePage'),
  menu: { group: 'building', label: (t) => t('People'), icon: 'People', permission: Permission.MembersRead },
}
