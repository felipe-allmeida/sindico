import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { initials } from '../../../lib/labels'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { Row } from '../../features/design/Row'
import { Avatar } from '../avatar/Avatar'
import { Ring } from './Ring'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'feedback', order: 60 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  return (
    <Piece names="Ring, Avatar" use={t('Ring draws a share from 0 to 100, in the colour of its state. Avatar stands for a person, with the initials.')}>
      <Row>
        <Ring percent={96} />
        <Ring percent={72} />
        <Ring percent={40} />
        <Ring percent={null} />
        <Avatar alt="Marina Duarte">{initials('Marina Duarte')}</Avatar>
        <Avatar alt="Paulo Reis">{initials('Paulo Reis')}</Avatar>
      </Row>
    </Piece>
  )
}
