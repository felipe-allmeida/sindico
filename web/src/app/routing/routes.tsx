import type { TFunction } from 'i18next'
import { features } from '../features'
import { menuGroups, type AppRoute, type MenuEntry, type MenuGroup } from './route'

export { menuGroups, type AppRoute, type MenuEntry, type MenuGroup }

/** The name of each part of the menu. */
export const menuGroupLabel = (t: TFunction, group: MenuGroup): string =>
  ({ service: t('Service'), management: t('Management'), building: t('Building'), control: t('Control') })[group]

/**
 * Every screen inside the building's panel, in the order of the menu. Each one is declared beside its page, in
 * `pages/<screen>/<Page>.route.ts`, and found here: a new screen adds its file and no line to this one.
 * @remarks Showing an entry is not an authorization: the API checks the permission of every request.
 */
export const routes: readonly AppRoute[] = Object.values(import.meta.glob<AppRoute>('../../pages/*/*.route.ts', { eager: true, import: 'route' }))
  .sort((a, b) => a.order - b.order || a.path.localeCompare(b.path))

/** Whether the part of the pilot a screen belongs to is on. Read at each render, since the switches can change. */
export function isOn(route: AppRoute): boolean {
  return route.feature === undefined || features[route.feature]
}
