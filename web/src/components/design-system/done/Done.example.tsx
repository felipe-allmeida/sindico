import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { Row } from '../../features/design/Row'
import { Button } from '../button/Button'
import { ErrorNote } from '../error-note/ErrorNote'
import { Loading } from '../loading/Loading'
import { Done, useDone } from './Done'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'feedback', order: 10 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  const [done, setDone] = useDone(3000)
  return (
    <Piece names="Done, useDone, ErrorNote, Loading" use={t('Done says that it worked, beside the button pressed, and leaves by itself. ErrorNote says what failed and stays. Loading holds the place while the data comes.')}>
      <Row>
        <Button variant="outlined" color="inherit" onClick={() => setDone(t('Saved'))}>{t('Save')}</Button>
        {done && <Done>{done}</Done>}
      </Row>
      <ErrorNote>{t('Something went wrong. Try again.')}</ErrorNote>
      <Loading />
    </Piece>
  )
}
