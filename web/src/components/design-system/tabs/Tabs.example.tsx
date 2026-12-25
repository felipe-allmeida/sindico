import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import Typography from '@mui/material/Typography'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { Tabs } from './Tabs'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'data', order: 50 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  return (
    <Piece names="Tabs" use={t('Parts of one screen that are not seen at the same time, such as the queue and the day of the bookings.')}>
      <Tabs label={t('Bookings')} items={[{ value: 'queue', label: t('To approve'), content: <Typography variant="body2">{t('The requests waiting for an answer.')}</Typography> }, { value: 'day', label: t('Day'), content: <Typography variant="body2">{t('The bookings of the day picked.')}</Typography> }]} />
    </Piece>
  )
}
