import { Permission } from '../../api/types'
import type { AppRoute } from '../../app/routing/route'
import { screen } from '../../app/routing/screen'

/** The address of this screen in the panel and its entry in the menu. */
export const route: AppRoute = {
  path: '/survey',
  order: 190,
  page: screen(() => import('./SurveyPage'), 'SurveyPage'),
  feature: 'survey',
  menu: { group: 'management', label: (t) => t('Survey'), icon: 'Star', permission: Permission.ServiceRead },
}
