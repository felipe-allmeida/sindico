import type { AppRoute } from '../../app/routing/route'
import { screen } from '../../app/routing/screen'

/** The address of this screen in the panel. */
export const route: AppRoute = {
  path: '/units/new/range',
  order: 320,
  page: screen(() => import('./NewUnitRangePage'), 'NewUnitRangePage'),
}
