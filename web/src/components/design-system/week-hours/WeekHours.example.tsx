import { useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { DayHours } from '../../../lib/weekHours'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { WeekHours } from './WeekHours'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'data', order: 100 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  const [week, setWeek] = useState<DayHours[]>([{ day: 'Monday', opens: '09:00', closes: '22:00' }, { day: 'Friday', opens: '19:00', closes: '01:00' }])
  return (
    <Piece names="WeekHours" use={t('WeekHours tells the hours of a week day by day: the switch turns the day on, the two times say when it opens and closes, and on a wide screen the bar shows where the hours fall from 0h to 24h. Closing at or before the opening is closing on the next day.')}>
      <WeekHours label={t('Days and hours')} closedLabel={t('Closed on this day')} value={week} onChange={setWeek} />
    </Piece>
  )
}
