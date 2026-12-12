import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../base/Button'
import { ErrorNote } from '../base/ErrorNote'

export type ErrorFallbackProps = {
  /** A screen keeps the menu and can be drawn again; the whole site can only be reloaded. */
  scope: 'page' | 'site'
  /** Draws the screen again, or reloads the site. */
  onRecover: () => void
}

/** What shows in the place of a screen, or of the whole site, that failed to draw. */
export function ErrorFallback({ scope, onRecover }: ErrorFallbackProps): ReactElement {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col items-start gap-3">
      <ErrorNote>{scope === 'page' ? t('This screen could not be shown. The menu still works.') : t('Something went wrong. Try again.')}</ErrorNote>
      <Button onClick={onRecover}>{scope === 'page' ? t('Try again') : t('Reload the page')}</Button>
    </div>
  )
}
