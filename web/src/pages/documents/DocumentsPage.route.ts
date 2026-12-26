import { Permission } from '../../api/types'
import type { AppRoute } from '../../app/routing/route'
import { screen } from '../../app/routing/screen'

/** The address of this screen in the panel and its entry in the menu. */
export const route: AppRoute = {
  path: '/documents',
  order: 200,
  page: screen(() => import('./DocumentsPage'), 'DocumentsPage'),
  feature: 'documents',
  menu: { group: 'management', label: (t) => t('Documents'), icon: 'Folder', permission: Permission.BuildingRead },
}
