import { Permission } from '../../api/types'
import type { AppRoute } from '../../app/routing/route'
import { screen } from '../../app/routing/screen'

/** The address of this screen in the panel and its entry in the menu. */
export const route: AppRoute = {
  path: '/procurements',
  order: 140,
  page: screen(() => import('./ProcurementsPage'), 'ProcurementsPage'),
  feature: 'procurements',
  menu: { group: 'management', label: (t) => t('Hirings'), icon: 'Quotes', permission: Permission.FinanceRead },
}
