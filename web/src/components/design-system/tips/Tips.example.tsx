import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import Box from '@mui/material/Box'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { Tips } from './Tips'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'feedback', order: 20 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  return (
    <Piece names="Tips" use={t('Tips about the panel over the photos beside the sign-in, one at a time: they turn by themselves, hold while pointed at or under the keyboard, and the button goes to the next one. On a phone one tip shows for the visit, and none turns when the device asks for less motion.')}>
      <Box sx={{ borderRadius: 1.5, bgcolor: 'rail.main', color: 'rail.contrastText', p: 2.5 }}>
        <Tips tips={[
          { where: t('Notices'), text: t('A tip says in one line what a screen of the panel does for the building.') },
          { where: t('Components'), text: t('Each screen is put together from the pieces on this page.') },
        ]} />
      </Box>
    </Piece>
  )
}
