import type { AppRoute } from '../../app/routing/route'
import { screen } from '../../app/routing/screen'

/** The address of this screen in the panel. */
export const route: AppRoute = {
  path: '/tickets/:id',
  order: 30,
  page: screen(() => import('./TicketPage'), 'TicketPage'),
}
