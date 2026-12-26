import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { LineChart } from './LineChart'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'data', order: 100, wide: true }

export function Example(): ReactElement {
  const { t } = useTranslation()
  return (
    <Piece names="LineChart" use={t('Follows one amount over time, such as the balance at the end of each month. Below zero the line can turn red, and the numbers are also in a table.')}>
      <LineChart title={t('Balance at the end of each month')} dataLabel={t('See the numbers')} categoryLabel={t('Month')}
        series={[{ id: 'balance', label: t('Balance') }]} splitAtZero={{ below: 'var(--mui-palette-error-main)', above: 'var(--mui-palette-text-primary)' }}
        data={[{ category: '1', values: { balance: -20 } }, { category: '2', values: { balance: 15 } }, { category: '3', values: { balance: 40 } }]} />
    </Piece>
  )
}
