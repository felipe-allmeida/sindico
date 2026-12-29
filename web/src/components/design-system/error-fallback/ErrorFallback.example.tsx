import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { ErrorFallback } from './ErrorFallback'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'feedback', order: 30 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  return (
    <Piece names="ErrorFallback" use={t('What shows in the place of a screen that failed to draw: the menu stays and the screen can be drawn again. When the whole site fails, it offers to reload the page.')}>
      <ErrorFallback scope="page" onRecover={() => {}} />
    </Piece>
  )
}
