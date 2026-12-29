import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { Row } from '../../features/design/Row'
import { Brand } from './Brand'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'feedback', order: 40 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  return (
    <Piece names="Brand" use={t('The name of the service, over two lines, at the top of the public pages and of the sign-in. A page about one product shows it beside the name.')}>
      <Row>
        <Brand />
        <Brand product={t('For condominiums')} />
      </Row>
    </Piece>
  )
}
