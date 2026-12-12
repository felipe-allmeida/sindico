import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/space-grotesk'
import '@fontsource-variable/inter'
import './index.css'
import './i18n'
import { useTranslation } from 'react-i18next'
import { App } from './app/App'
import { ErrorBoundary } from './app/ErrorBoundary'
import { Button, ErrorNote } from './components/ui'

/** What the site shows when its frame fails to draw: only reloading the page can help. */
function SiteFailure() {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col items-start gap-3 p-8">
      <ErrorNote>{t('Something went wrong. Try again.')}</ErrorNote>
      <Button onClick={() => location.reload()}>{t('Reload the page')}</Button>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary fallback={() => <SiteFailure />}>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
