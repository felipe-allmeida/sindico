import type { AppRoute } from '../../app/routing/route'
import { screen } from '../../app/routing/screen'

/** The address of this screen in the panel. */
export const route: AppRoute = {
  path: '/units/:unitId',
  order: 330,
  page: screen(() => import('./UnitPage'), 'UnitPage'),
}
