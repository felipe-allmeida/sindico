import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import Box from '@mui/material/Box'
import { initials } from '../../../lib/labels'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { Avatar } from '../avatar/Avatar'
import { ListItem } from '../list-item/ListItem'
import { List } from '../list/List'
import { Card } from './Card'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'structure', order: 20 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  return (
    <Piece names="Card, List, ListItem" use={t('Card is a block of the screen, with a name and one action; divider draws a line under the name. List with dividers puts things one under the other with a line between them.')}>
      <Card title={t('People')} action={{ label: t('Open the list'), to: '/people' }} divider>
        <List dividers>
          <ListItem><Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}><Avatar alt="">{initials('Marina Duarte')}</Avatar> Marina Duarte</Box></ListItem>
          <ListItem><Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}><Avatar alt="">{initials('Paulo Reis')}</Avatar> Paulo Reis</Box></ListItem>
        </List>
      </Card>
    </Piece>
  )
}
