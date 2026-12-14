import CssBaseline from '@mui/material/CssBaseline'
import { ThemeProvider } from '@mui/material/styles'
import type { ReactElement, ReactNode } from 'react'
import { theme } from './theme'

/**
 * The look of the site around what it holds: the theme, the base styles and the light or dark choice.
 * @remarks The choice is kept under the key theme, also read by public/theme.js before the page is drawn.
 */
export function SiteTheme({ children }: { children: ReactNode }): ReactElement {
  return (
    <ThemeProvider theme={theme} modeStorageKey="theme" defaultMode="system">
      <CssBaseline />
      {children}
    </ThemeProvider>
  )
}
