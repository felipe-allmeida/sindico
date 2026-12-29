import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import Typography from '@mui/material/Typography'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'structure', order: 10 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  return (
    <Piece names="Page, PageHeader, DetailHeader" use={t('Page holds a screen. PageHeader is its name, a line about it and its main action, as at the top of this one. DetailHeader is for the screen of one item, with the way back to the list.')}>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('One main action for each screen, on the right of the name.')}</Typography>
    </Piece>
  )
}
