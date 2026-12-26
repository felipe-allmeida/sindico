import type { AppRoute } from '../../app/routing/route'
import { screen } from '../../app/routing/screen'

/** The address of this screen in the panel. */
export const route: AppRoute = {
  path: '/conversations/:userId',
  order: 50,
  page: screen(() => import('./ConversationPage'), 'ConversationPage'),
}
