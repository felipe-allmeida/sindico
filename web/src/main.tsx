import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import Box from '@mui/material/Box'
import '@fontsource-variable/space-grotesk'
import '@fontsource-variable/inter'
import './i18n'
import { App } from './app/App'
import { ErrorBoundary } from './app/ErrorBoundary'
import { SiteTheme } from './theme/SiteTheme'
import { ErrorFallback } from './components/design-system/error-fallback/ErrorFallback'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SiteTheme>
      {/* When the frame of the site itself fails to draw, only reloading the page can help. */}
      <ErrorBoundary fallback={() => <Box sx={{ p: 4 }}><ErrorFallback scope="site" onRecover={() => location.reload()} /></Box>}>
        <App />
      </ErrorBoundary>
    </SiteTheme>
  </StrictMode>,
)
