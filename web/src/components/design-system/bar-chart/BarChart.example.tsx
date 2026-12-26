import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { BarChart } from './BarChart'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'data', order: 130, wide: true }

export function Example(): ReactElement {
  const { t } = useTranslation()
  return (
    <Piece names="BarChart" use={t('Compares a few amounts side by side, such as the requests opened and closed each week. The numbers are also in a table for who cannot see the bars.')}>
      <BarChart title={t('Requests by week')} dataLabel={t('See the numbers')} categoryLabel={t('Week')}
        series={[{ id: 'opened', label: t('Opened') }, { id: 'closed', label: t('Closed') }]}
        data={[{ category: '1', values: { opened: 6, closed: 4 } }, { category: '2', values: { opened: 3, closed: 5 } }, { category: '3', values: { opened: 4, closed: 4 } }]} />
    </Piece>
  )
}
