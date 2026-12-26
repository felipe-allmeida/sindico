import { Permission } from '../../api/types'
import type { AppRoute } from '../../app/routing/route'
import { screen } from '../../app/routing/screen'

/** The address of this screen in the panel and its entry in the menu. */
export const route: AppRoute = {
  path: '/reservations',
  order: 250,
  page: screen(() => import('./ReservationsPage'), 'ReservationsPage'),
  menu: { group: 'building', label: (t) => t('Bookings'), icon: 'Calendar', permission: Permission.BuildingRead },
}
