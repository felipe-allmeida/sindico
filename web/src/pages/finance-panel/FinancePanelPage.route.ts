import type { AppRoute } from '../../app/routing/route'
import { screen } from '../../app/routing/screen'

/** The address of this screen in the panel. */
export const route: AppRoute = {
  path: '/accounts/panel',
  order: 110,
  page: screen(() => import('./FinancePanelPage'), 'FinancePanelPage'),
  feature: 'accounts',
}
