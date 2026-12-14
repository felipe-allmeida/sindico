import { Row } from '../../design-system/row/Row'
import { Column } from '../../design-system/column/Column'
import type { Dashboard } from '../../../api/types'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Tile } from './Tile'

type UnitCountsProps = {
  dashboard: Dashboard
}

export function UnitCounts({ dashboard }: UnitCountsProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Row spacing={1.5}>
      <Column sm={4} stretch>
        <Tile to="/units" value={dashboard.units} label={t('Units')} />
      </Column>
      <Column sm={4} stretch>
        <Tile to="/units" value={dashboard.unitsWithoutResident} label={t('Units without anyone linked')}
          hint={t('Nobody in these units can open a request yet.')} />
      </Column>
      <Column sm={4} stretch>
        <Tile to="/people" value={dashboard.residents} label={t('People linked to a unit')} />
      </Column>
    </Row>
  )
}
