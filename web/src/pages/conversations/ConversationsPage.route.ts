import { Permission } from '../../api/types'
import type { AppRoute } from '../../app/routing/route'
import { screen } from '../../app/routing/screen'

/** The address of this screen in the panel and its entry in the menu. */
export const route: AppRoute = {
  path: '/conversations',
  order: 40,
  page: screen(() => import('./ConversationsPage'), 'ConversationsPage'),
  menu: { group: 'service', label: (t) => t('Conversations'), icon: 'ChatBubble', permission: Permission.ConversationsRead },
}
