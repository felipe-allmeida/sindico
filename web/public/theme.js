// Applies the theme the person picked before the page is drawn, so a dark choice never flashes light first.
// The same key and values are read and written by src/lib/theme.ts.
try {
  var theme = localStorage.getItem('theme')
  if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme
} catch (e) {
  // Storage may be blocked; the site then follows the device.
}
