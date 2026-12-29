import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { Row } from '../../features/design/Row'
import { Button } from './Button'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'actions', order: 10 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  return (
    <Piece names="Button" use={t('The filled button (contained) is the main action, one for each screen or form. The outlined one is for the rest, and the red one is for what removes or closes. With to, it is a link to another screen that looks like a button.')}>
      <Row>
        <Button variant="contained">{t('Save')}</Button>
        <Button variant="outlined" color="inherit">{t('Cancel')}</Button>
        <Button variant="outlined" color="error">{t('Remove')}</Button>
        <Button variant="contained" disabled>{t('Sending…')}</Button>
        <Button to="/design" variant="outlined" color="inherit">{t('Open the list')}</Button>
      </Row>
    </Piece>
  )
}
