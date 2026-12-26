import type { AppRoute } from '../../app/routing/route'
import { screen } from '../../app/routing/screen'

/** The address of this screen in the panel. */
export const route: AppRoute = {
  path: '/units/import',
  order: 270,
  page: screen(() => import('./ImportPage'), 'ImportPage'),
}
