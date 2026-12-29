import type { ComponentType } from 'react'
import type { TFunction } from 'i18next'
import type { Permission } from '../../api/types'
import type { IconName } from '../../components/design-system/icon/Icon'
import type { Feature } from '../features'

/** One permission of the API, such as tickets:open. */
type PermissionName = (typeof Permission)[keyof typeof Permission]

/** The parts of the menu, in their order: serving people, running the building, the building itself and checking. */
export const menuGroups = ['service', 'management', 'building', 'control'] as const

/** A part of the menu, such as management. */
export type MenuGroup = (typeof menuGroups)[number]

/** An entry of the menu: its name, its icon and who sees it. */
export type MenuEntry = {
  /** The part of the menu it sits in; the home screen sits above all of them. */
  group?: MenuGroup
  /** The name in the menu, which may depend on what the person can do. */
  label: (t: TFunction, can: (permission: PermissionName) => boolean) => string
  icon: IconName
  /** The permission that shows the entry; null shows it to everyone in the building. */
  permission: PermissionName | null
  /** Marks the entry only on its own address, not on the addresses under it. */
  end?: boolean
}

/**
 * A screen of the building's panel. Each screen declares its own, as `route` in a `<Page>.route.ts` file beside the
 * page, and routes.tsx finds it there.
 */
export type AppRoute = {
  /** The address, from the root of the site. */
  path: string
  /** Its turn among the screens, which is the order of the menu. Screens with the same turn go by their address. */
  order: number
  page: ComponentType
  /** The part of the pilot the screen belongs to; off, the screen and its menu entry are gone. */
  feature?: Feature
  /** Its entry in the menu, when it has one. Screens of one item are reached from their list. */
  menu?: MenuEntry
}
