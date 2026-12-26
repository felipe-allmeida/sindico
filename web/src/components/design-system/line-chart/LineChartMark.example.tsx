import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { chartColor } from '../pie-chart/PieChart'
import { LineChart } from './LineChart'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'data', order: 110, wide: true }

export function Example(): ReactElement {
  const { t } = useTranslation()
  return (
    <Piece names="LineChart, broken line and mark" use={t('A series can be a broken line, for what is expected and not yet known, and one category can take an upright line with a few words, such as today. A count starts its axis at zero.')}>
      <LineChart title={t('Balance at the end of each month')} dataLabel={t('See the numbers')} categoryLabel={t('Month')} dashed={['expected']} mark={{ category: '3', label: t('Today') }}
        series={[{ id: 'balance', label: t('Balance'), color: chartColor('blue') }, { id: 'expected', label: t('Expected'), color: chartColor('blue') }]}
        data={[{ category: '1', values: { balance: 20 } }, { category: '2', values: { balance: 35 } }, { category: '3', values: { balance: 30, expected: 30 } }, { category: '4', values: { expected: 42 } }]} />
    </Piece>
  )
}
