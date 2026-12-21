/** Whether the drawings of the opening move, shared by all of them. */
export type Motion = {
  moving: () => boolean
  /** Calls the listener at each change, and returns what stops the calls. */
  follow: (listener: () => void) => () => void
}

/**
 * Wires the button that pauses the drawings of the opening.
 * @remarks Nothing moves when the device asks for less motion, so the button is only shown when there is something to pause.
 */
export function startMotion(button: HTMLButtonElement | null): Motion {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)')
  const listeners = new Set<() => void>()
  let paused = false

  function show(): void {
    if (button) button.hidden = calm.matches
    button?.setAttribute('aria-pressed', String(paused))
  }

  function change(): void {
    show()
    for (const listener of listeners) listener()
  }

  button?.addEventListener('click', () => { paused = !paused; change() })
  calm.addEventListener('change', change)
  show()
  return {
    moving: () => !paused && !calm.matches,
    follow: (listener) => {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
  }
}
