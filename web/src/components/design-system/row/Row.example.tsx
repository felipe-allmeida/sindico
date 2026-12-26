import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { Placeholder } from '../../features/design/Placeholder'
import { Column } from '../column/Column'
import { Row as LayoutRow } from './Row'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'structure', order: 60 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  return (
    <Piece names="Row, Column" use={t('Row has 12 spans. A Column fills the row on a phone unless a smaller span is set.')}>
      <LayoutRow spacing={1.5}>
        <Column sm={4}><Placeholder>sm 4</Placeholder></Column>
        <Column sm={8}><Placeholder>sm 8</Placeholder></Column>
      </LayoutRow>
    </Piece>
  )
}
