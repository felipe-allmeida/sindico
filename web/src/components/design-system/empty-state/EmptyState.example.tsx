import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { Button } from '../button/Button'
import { EmptyState } from './EmptyState'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'structure', order: 40 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  return (
    <Piece names="EmptyState" use={t('What a list says when it has nothing, with the action that fills it. A screen does not stay blank.')}>
      <EmptyState action={<Button variant="outlined" color="inherit">{t('Add person')}</Button>}>{t('Nobody registered yet.')}</EmptyState>
    </Piece>
  )
}
