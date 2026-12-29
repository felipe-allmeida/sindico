import type { AppRoute } from '../../app/routing/route'
import { screen } from '../../app/routing/screen'

/** The address of this screen in the panel. */
export const route: AppRoute = {
  path: '/commitments/deadlines/:id',
  order: 90,
  page: screen(() => import('./DeadlinePage'), 'DeadlinePage'),
}
