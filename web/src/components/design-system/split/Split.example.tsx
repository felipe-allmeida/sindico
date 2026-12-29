import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { Placeholder } from '../../features/design/Placeholder'
import { Split } from './Split'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'structure', order: 50 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  return (
    <Piece names="Split" use={t('Two columns on a wide screen, the narrow one on the side named, and one column on a phone.')}>
      <Split side="right" aside={<Placeholder>aside</Placeholder>}>
        <Placeholder>children</Placeholder>
      </Split>
    </Piece>
  )
}
