import type { AppRoute } from '../../app/routing/route'
import { screen } from '../../app/routing/screen'

/** The address of this screen in the panel. */
export const route: AppRoute = {
  path: '/accounts/import',
  order: 160,
  page: screen(() => import('./ImportStatementPage'), 'ImportStatementPage'),
  feature: 'accounts',
}
