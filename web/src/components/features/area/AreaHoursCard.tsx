import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { sameEveryDay } from '../../../lib/weekHours'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { WeekHours } from '../../design-system/week-hours/WeekHours'
import { muted } from '../areas/look'
import type { AreaTabProps } from './AreaDataCard'

type AreaHoursCardProps = AreaTabProps & {
  /** Whether a save was tried with a day that opens and has no time. */
  incomplete?: boolean
}

/**
 * When the area is open, day by day.
 * @remarks An area registered before the days existed has its hours as a text. The text is shown, and goes on being what
 * the resident is told, until the days are told here.
 */
export function AreaHoursCard({ draft, onChange, incomplete }: AreaHoursCardProps): ReactElement {
  const { t } = useTranslation()
  const untold = draft.schedule.length === 0
  return (
    <Card>
      {untold && draft.hours.trim() && (
        <Typography variant="body2" sx={{ ...muted, mb: 2, overflowWrap: 'anywhere' }}>
          {t('Today the resident is told: “{{hours}}”. Turn on the days the area opens to tell the hours day by day.', { hours: draft.hours.trim() })}
        </Typography>
      )}
      <WeekHours label={t('Days and hours')} closedLabel={t('Closed on this day')} value={draft.schedule} onChange={(schedule) => onChange({ schedule })} />
      {incomplete && <Box sx={{ mt: 1.5 }}><ErrorNote>{t('Fill in the time each day opens and closes.')}</ErrorNote></Box>}
      {!untold && (
        <Box sx={{ display: 'flex', mt: 1.5, ml: -1, textAlign: 'left' }}>
          <Button variant="text" fullWidth={false} onClick={() => onChange({ schedule: sameEveryDay(draft.schedule) })}>{t('Use the first hours on every day')}</Button>
        </Box>
      )}
    </Card>
  )
}
