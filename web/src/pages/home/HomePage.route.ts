import type { AppRoute } from '../../app/routing/route'
import { screen } from '../../app/routing/screen'

/** The address of this screen in the panel and its entry in the menu. */
export const route: AppRoute = {
  path: '/',
  order: 10,
  page: screen(() => import('./HomePage'), 'HomePage'),
  menu: { label: (t) => t('Home'), icon: 'Home', permission: null, end: true },
}
