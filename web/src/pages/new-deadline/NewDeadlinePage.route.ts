import type { AppRoute } from '../../app/routing/route'
import { screen } from '../../app/routing/screen'

/** The address of this screen in the panel. */
export const route: AppRoute = {
  path: '/commitments/deadlines/new',
  order: 70,
  page: screen(() => import('./NewDeadlinePage'), 'NewDeadlinePage'),
}
