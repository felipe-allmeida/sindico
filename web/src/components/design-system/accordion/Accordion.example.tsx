import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { Accordion } from './Accordion'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'forms', order: 50 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  return (
    <Piece names="Accordion" use={t('An accordion lets people open the answer they want to read. The native version also works on a static page.')}>
      <Accordion title={t('Does the resident need to install an app?')} native>
        {t('No. The resident talks to the building through WhatsApp: opens requests, reads the notices and asks about the building.')}
      </Accordion>
    </Piece>
  )
}
