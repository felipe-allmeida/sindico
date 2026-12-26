import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import Box from '@mui/material/Box'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { Row } from '../../features/design/Row'
import { Done, useDone } from '../done/Done'
import { Confirm } from './Confirm'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'actions', order: 20 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  const [confirmed, setConfirmed] = useDone(3000)
  return (
    <Piece names="Confirm" use={t('For what is not taken back: removing, closing, running a draw. The question takes the place of the button and no window opens over the screen. Escape goes back.')}>
      <Row>
        <Confirm label={t('Remove')} question={t('Residents will stop seeing this document.')} yes={t('Yes, remove it')} onConfirm={() => setConfirmed(t('Removed'))} />
      </Row>
      <Row>
        <Confirm as="link" label={t('Remove')} yes={t('Yes, remove it')} onConfirm={() => setConfirmed(t('Removed'))} />
        <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, borderRadius: 999, border: 1, borderColor: 'divider', py: 0.5, pl: 1.5, pr: 0.75, typography: 'body2' }}>
          Marina Duarte
          <Confirm as="icon" label="×" name={t('Remove')} yes={t('Yes, take it back')} onConfirm={() => setConfirmed(t('Removed'))} />
        </Box>
        {confirmed && <Done>{confirmed}</Done>}
      </Row>
    </Piece>
  )
}
