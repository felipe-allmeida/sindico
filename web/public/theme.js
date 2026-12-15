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
})()
