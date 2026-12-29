import type { AppRoute } from '../../app/routing/route'
import { screen } from '../../app/routing/screen'

/** The address of this screen in the panel. */
export const route: AppRoute = {
  path: '/units/new',
  order: 310,
  page: screen(() => import('./NewUnitPage'), 'NewUnitPage'),
}
