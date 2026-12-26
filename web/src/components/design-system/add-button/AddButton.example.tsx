import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import Box from '@mui/material/Box'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { AddButton } from './AddButton'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'data', order: 100 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  return (
    <Piece names="AddButton" use={t('AddButton is the action that creates something on a screen: the button with its text on a wide screen, a round plus above the bar of the menu on a phone. One for each screen, and it leaves the phone while a form or an item is open.')}>
      {/* The frame holds the round button inside the sample, as the screen of a phone would. */}
      <Box sx={{ position: 'relative', transform: 'translateZ(0)', minHeight: { xs: 160, md: 0 }, display: 'flex', alignItems: 'start' }}>
        <AddButton label={t('Add deadline')} onClick={() => {}} />
      </Box>
    </Piece>
  )
}
