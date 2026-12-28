import { useLayoutEffect, useState } from 'react'

/**
 * Whether an element is at least so many pixels wide, measured again whenever its width changes. It answers for the
 * element itself and not for the window: a card beside a list is narrow on a screen that is wide. Before the element
 * is measured the answer is no. The first value returned is the ref to give to the element.
 */
export function useAtLeast(min: number): readonly [(node: HTMLElement | null) => void, boolean] {
  const [node, setNode] = useState<HTMLElement | null>(null)
  const [roomy, setRoomy] = useState(false)

  useLayoutEffect(() => {
    if (!node) return
    setRoomy(node.getBoundingClientRect().width >= min)
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver((entries) => {
      const last = entries[entries.length - 1]
      if (last) setRoomy(last.contentRect.width >= min)
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [node, min])

  return [setNode, roomy]
}
