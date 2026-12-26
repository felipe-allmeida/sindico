import type { AppRoute } from '../../app/routing/route'
import { screen } from '../../app/routing/screen'

/** The address of this screen in the panel. */
export const route: AppRoute = {
  path: '/accounts/summary',
  order: 120,
  page: screen(() => import('./MonthSummaryPage'), 'MonthSummaryPage'),
  feature: 'accounts',
}
