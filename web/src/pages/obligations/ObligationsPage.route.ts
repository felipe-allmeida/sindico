import type { AppRoute } from '../../app/routing/route'
import { screen } from '../../app/routing/screen'

// The deadlines of the building are a tab of Commitments; the address stays for links already sent.
/** The address of this screen in the panel. */
export const route: AppRoute = {
  path: '/obligations',
  order: 190,
  page: screen(() => import('./ObligationsPage'), 'ObligationsPage'),
}
