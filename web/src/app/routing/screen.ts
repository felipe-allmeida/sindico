import { lazy, type ComponentType, type LazyExoticComponent } from 'react'

/** Marks, for this tab, that the site was already reloaded once because a screen could not be fetched. */
const reloadedKey = 'sindico.reloaded-for-screen'

/**
 * A screen whose code is fetched only when it is first shown, so opening the site downloads the frame and the
 * screen asked for, not every screen.
 * @remarks A deploy replaces the files of the screens. A tab opened before it asks for a file that no longer
 * exists; the page is then reloaded once to get the new ones. If the file still cannot be fetched, the error
 * reaches the error boundary of the screen.
 */
export function screen<K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K): LazyExoticComponent<ComponentType> {
  return lazy(async () => {
    try {
      const module = await load()
      sessionStorage.removeItem(reloadedKey)
      return { default: module[name] }
    } catch (error) {
      if (sessionStorage.getItem(reloadedKey) === null) {
        sessionStorage.setItem(reloadedKey, '1')
        location.reload()
        return new Promise<never>(() => {})
      }
      throw error
    }
  })
}
