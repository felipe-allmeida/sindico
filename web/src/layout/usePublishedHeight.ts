import { useCallback } from 'react'

/**
 * Publishes the height of a bar of the panel as a CSS variable of the page, so a screen can pin something beside the
 * bar without knowing what is inside it (see theme/bars). A hidden bar publishes zero.
 *
 * @param name The variable, such as --panel-top.
 * @returns The ref to put on the bar.
 */
export function usePublishedHeight(name: '--panel-top' | '--panel-bottom'): (node: HTMLElement | null) => (() => void) | undefined {
  return useCallback((node) => {
    if (!node || typeof ResizeObserver === 'undefined') return undefined
    const root = document.documentElement
    const observer = new ResizeObserver(() => root.style.setProperty(name, `${node.offsetHeight}px`))
    observer.observe(node)
    return () => {
      observer.disconnect()
      root.style.removeProperty(name)
    }
  }, [name])
}
