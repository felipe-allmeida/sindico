import type { AppRoute } from '../../app/routing/route'
import { screen } from '../../app/routing/screen'

/** The address of this screen in the panel. */
export const route: AppRoute = {
  path: '/procurements/:id',
  order: 150,
  page: screen(() => import('./ProcurementPage'), 'ProcurementPage'),
  feature: 'procurements',
}
