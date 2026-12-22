type ClarityQueue = ((...args: unknown[]) => void) & { q?: unknown[][] }

/** Loads the same Clarity project as the public site after the panel opens a session. */
export function startPanelClarity(): void {
  if (!import.meta.env.PROD || window.location.hash) return

  const browser = window as Window & { clarity?: ClarityQueue }
  if (browser.clarity) return

  const queue: ClarityQueue = (...args) => {
    (queue.q ??= []).push(args)
  }
  browser.clarity = queue

  const script = document.createElement('script')
  script.async = true
  script.src = 'https://www.clarity.ms/tag/zwk9p4wmmt'
  document.head.append(script)
}
