import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { CommonArea } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { AreaPhotos } from './AreaPhotos'

type AreaPhotosCardProps = {
  area: CommonArea
}

export function AreaPhotosCard({ area }: AreaPhotosCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Card title={t('Photos')}>
      <AreaPhotos area={area} writes />
    </Card>
  )
}
