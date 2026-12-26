import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { ThemePicker } from './ThemePicker'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'forms', order: 40 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  return (
    <Piece names="ThemePicker" use={t('The look of the site: the one of the system, light or dark. It applies at once and stays on this device. It sits on My account; the menu of the person has it too.')}>
      <ThemePicker />
    </Piece>
  )
}
