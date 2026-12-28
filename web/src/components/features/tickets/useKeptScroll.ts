import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'

/** Where each list was left, by its filters, while the page stays open. A reload starts from the top. */
const kept = new Map<string, number>()

/**
 * Keeps the point a list was scrolled to, so opening an item and coming back shows the same lines; a list with other
 * filters starts from the top.
 * @param key What tells one list from another: its filters, its search and its order.
 * @param ready Whether the lines are drawn, so there is something to scroll to.
 * @param own Whether the list scrolls by itself, in the element of the returned ref, or with the page.
 */
export function useKeptScroll(key: string, ready: boolean, own: boolean): RefObject<HTMLDivElement | null> {
  const box = useRef<HTMLDivElement | null>(null)

  useLayoutEffect(() => {
    if (!ready) return
    const top = kept.get(key)
    if (own) box.current?.scrollTo?.({ top: top ?? 0 })
    else if (top !== undefined) window.scrollTo?.({ top })
  }, [key, ready, own])

  useEffect(() => {
    if (!ready) return
    const target: HTMLElement | Window | null = own ? box.current : window
    if (!target) return
    const save = () => kept.set(key, own ? box.current?.scrollTop ?? 0 : window.scrollY)
    target.addEventListener('scroll', save, { passive: true })
    return () => target.removeEventListener('scroll', save)
  }, [key, ready, own])

  return box
}

/** Forgets every point kept, between tests. */
export function forgetKeptScroll(): void {
  kept.clear()
}
