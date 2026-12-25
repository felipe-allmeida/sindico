import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import Box from '@mui/material/Box'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { AddMenu } from './AddMenu'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'data', order: 100 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  return (
    <Piece names="AddMenu" use={t('AddMenu is the AddButton of a screen that creates in more than one way: the ways open in a menu under the button on a wide screen and in a sheet from below on a phone, each with a line on what it does.')}>
      <Box sx={{ position: 'relative', transform: 'translateZ(0)', minHeight: { xs: 160, md: 0 }, display: 'flex', alignItems: 'start' }}>
        <AddMenu label={t('Add units')} items={[
          { label: t('One unit'), detail: t('Tower and number. The resident can be registered right after.'), icon: 'Building', to: '/design' },
          { label: t('Several at once'), detail: t('From the first to the last, in one or more towers.'), icon: 'Add', to: '/design' },
        ]} />
      </Box>
    </Piece>
  )
}
