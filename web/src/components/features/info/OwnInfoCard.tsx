import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import type { BuildingInfo } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { List } from '../../design-system/list/List'
import { ListItem } from '../../design-system/list-item/ListItem'
import { OwnItem } from './OwnItem'
import { Shown } from './Shown'
import { OwnForm } from './OwnForm'

type OwnInfoCardProps = {
  writes: boolean
  own: BuildingInfo[]
}

export function OwnInfoCard({ writes, own }: OwnInfoCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <div><Card title={t('Only in this building')}>
      {writes && <Typography variant="body2" sx={{ mb: 1.5, color: 'text.secondary' }}>{t('Anything else residents ask that is not in the list.')}</Typography>}
      <List dividers>
        {own.map((item) => (
          <ListItem key={item.id}><Box>
            {writes ? <OwnItem item={item} /> : <Shown title={item.title} text={item.text} />}
          </Box></ListItem>
        ))}
        {writes && <ListItem><OwnForm /></ListItem>}
      </List>
    </Card></div>
  )
}
