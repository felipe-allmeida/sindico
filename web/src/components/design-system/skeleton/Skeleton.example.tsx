import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { LinearProgress } from '../linear-progress/LinearProgress'
import { Link as AppLink } from '../link/Link'
import { Skeleton } from './Skeleton'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'data', order: 120 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  return (
    <Piece names="Skeleton, LinearProgress, Link" use={t('Skeleton holds the shape of a list while it loads. LinearProgress shows how far a share has gone. Link takes to another screen inside a text.')}>
      <Skeleton rows={2} label={t('Loading')} />
      <LinearProgress label={t('Paid')} variant="determinate" value={70} />
      <AppLink to="/design">{t('See the month')}</AppLink>
    </Piece>
  )
}
