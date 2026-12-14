// Applies the look before the page is drawn, so a dark choice never flashes light first.
// The key and values are the ones MUI keeps (see src/app/App.tsx): light, dark or system.
try {
  var mode = localStorage.getItem('theme')
  if (mode !== 'light' && mode !== 'dark') mode = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  document.documentElement.setAttribute('data-theme', mode)
} catch (e) {
  // Storage may be blocked; MUI then follows the device once the site starts.
}
