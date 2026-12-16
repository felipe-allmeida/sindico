// Applies the look before the page is drawn and wires the controls on the static landing page.
// The key and values are the ones MUI keeps (see src/theme/SiteTheme.tsx): light, dark or system.
(() => {
  const landingDefault = document.currentScript?.getAttribute('data-default-theme')
  let saved
  try {
    saved = localStorage.getItem('theme')
  } catch {
    // The theme still works when storage is blocked.
  }
  let mode = saved === 'light' || saved === 'dark'
    ? saved
    : landingDefault ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
  const root = document.documentElement
  root.setAttribute('data-theme', mode)

  if (landingDefault === null || landingDefault === undefined) return
  document.addEventListener('DOMContentLoaded', () => {
    wireHeaderAnchors()

    const menu = document.querySelector('[data-landing-menu]')
    if (menu) {
      menu.addEventListener('click', (event) => {
        if (event.target.closest('a')) menu.open = false
      })
      menu.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape' || !menu.open) return
        menu.open = false
        menu.querySelector('summary').focus()
      })
      const closeOutside = (event) => {
        if (menu.open && !menu.contains(event.target)) menu.open = false
      }
      document.addEventListener('click', closeOutside)
      document.addEventListener('focusin', closeOutside)
    }

    const toggle = document.querySelector('[data-landing-theme-toggle]')
    if (!toggle) return

    toggle.setAttribute('aria-pressed', String(mode === 'dark'))
    toggle.removeAttribute('hidden')
    toggle.addEventListener('click', () => {
      mode = mode === 'light' ? 'dark' : 'light'
      root.setAttribute('data-theme', mode)
      toggle.setAttribute('aria-pressed', String(mode === 'dark'))
      try {
        localStorage.setItem('theme', mode)
      } catch {
        // The change remains active for this page.
      }
    })
  })

  function wireHeaderAnchors() {
    const header = document.querySelector('[data-landing-header]')
    if (!header) return

    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
    let frame = null
    const stopScroll = () => {
      if (frame !== null) window.cancelAnimationFrame(frame)
      frame = null
    }
    for (const event of ['wheel', 'pointerdown', 'keydown', 'popstate']) {
      window.addEventListener(event, stopScroll, { passive: true })
    }

    header.addEventListener('click', (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return

      const link = event.target.closest('a[href^="#"]')
      const target = link && document.getElementById(link.hash.slice(1))
      if (!target || reducedMotion.matches) return

      event.preventDefault()
      stopScroll()
      if (window.location.hash !== link.hash) window.history.pushState(null, '', link.hash)
      target.setAttribute('tabindex', '-1')
      target.focus({ preventScroll: true })

      const start = window.scrollY
      const bottom = root.scrollHeight - root.clientHeight
      const end = Math.min(start + target.getBoundingClientRect().top, bottom)
      const distance = end - start
      if (distance === 0) return

      const duration = Math.min(1200, Math.max(500, 400 + Math.abs(distance) * 0.16))
      let startedAt
      const scrollFrame = (now) => {
        startedAt ??= now
        const progress = Math.min((now - startedAt) / duration, 1)
        const eased = 1 - (1 - progress) ** 3
        window.scrollTo({ top: start + distance * eased, behavior: 'instant' })
        frame = progress < 1 ? window.requestAnimationFrame(scrollFrame) : null
      }
      frame = window.requestAnimationFrame(scrollFrame)
    })
  }
})()
