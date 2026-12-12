import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/space-grotesk'
import '@fontsource-variable/inter'
import './index.css'
import './i18n'
import { App } from './app/App'
import { ErrorBoundary } from './app/ErrorBoundary'
import { ErrorFallback } from './components/composed/ErrorFallback'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* When the frame of the site itself fails to draw, only reloading the page can help. */}
    <ErrorBoundary fallback={() => <div className="p-8"><ErrorFallback scope="site" onRecover={() => location.reload()} /></div>}>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
