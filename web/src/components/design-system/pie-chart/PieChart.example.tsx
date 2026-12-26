import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { PieChart } from './PieChart'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'data', order: 160, wide: true }

export function Example(): ReactElement {
  const { t } = useTranslation()
  return (
    <Piece names="PieChart" use={t('Shows the parts of a whole. With a number in the middle it becomes a ring, each part in a colour of the charts of the theme, which names the part and never says how it stands. The numbers are also in a table.')}>
      <PieChart title={t('Requests by subject')} dataLabel={t('See the numbers')} categoryLabel={t('Subject')} valueLabel={t('Requests')}
        center={{ value: '82%', label: t('without the team') }}
        data={[{ id: 'a', label: t('Maintenance'), value: 9, tone: 'blue' }, { id: 'b', label: t('Bookings'), value: 6, tone: 'teal' }, { id: 'c', label: t('Documents and notices'), value: 3, tone: 'purple' }, { id: 'd', label: t('Became a request'), value: 3, tone: 'orange' }, { id: 'e', label: t('No answer'), value: 1, tone: 'grey' }]} />
    </Piece>
  )
}
