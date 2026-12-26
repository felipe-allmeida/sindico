import type { AppRoute } from '../../app/routing/route'
import { screen } from '../../app/routing/screen'

/** The address of this screen in the panel. */
export const route: AppRoute = {
  path: '/areas/:id',
  order: 240,
  page: screen(() => import('./AreaPage'), 'AreaPage'),
}
