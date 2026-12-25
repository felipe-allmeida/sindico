import Box from '@mui/material/Box'
import Switch from '@mui/material/Switch'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { barOf, dayName, weekdays, withDay, withHours, type DayHours } from '../../../lib/weekHours'
import { Input } from '../input/Input'

export type WeekHoursProps = {
  /** What the hours are of, said to a screen reader and written over the days. */
  label: string
  /** The days that open, each with its hours. A day that is not here is closed. */
  value: readonly DayHours[]
  onChange: (days: DayHours[]) => void
  /** What is written on a day that is off. */
  closedLabel: string
}

const marks = [0, 6, 12, 18, 24]

/** The columns of a line on a wide screen: the switch with the day, the two times, and the bar of the day. */
const wide = '150px 210px minmax(0, 1fr)'

/**
 * A field of a time, narrow enough for two to fit beside the day on a phone: the clock the browser draws inside it
 * is left out, since the time is typed.
 */
const time = {
  width: { xs: 72, md: 84 },
  '& input': { px: 0.5, textAlign: 'center', fontVariantNumeric: 'tabular-nums' },
  '& input::-webkit-calendar-picker-indicator': { display: 'none' },
} as const

/**
 * The hours of a week, day by day: a switch turns the day on, two times say when it opens and closes, and on a wide
 * screen a bar from 0h to 24h shows where the hours fall.
 * @remarks A day turned on starts with the hours of the first day that is on, so the same hours are typed once. A closing
 * time that is not after the opening is on the next day, and the bar shows it in two pieces.
 */
export function WeekHours({ label, value, onChange, closedLabel }: WeekHoursProps): ReactElement {
  const { t } = useTranslation()
  return (
    <Box role="group" aria-label={label}>
      <Box sx={{ display: { xs: 'block', md: 'grid' }, gridTemplateColumns: '380px minmax(0, 1fr)', columnGap: 2.5, alignItems: 'end', mb: 0.75 }}>
        <Typography variant="title" component="h3">{label}</Typography>
        <Box aria-hidden sx={{ display: { xs: 'none', md: 'flex' }, justifyContent: 'space-between', typography: 'caption', color: 'text.secondary' }}>
          {marks.map((hour) => <span key={hour}>{t('{{hour}}h{{minutes}}', { hour, minutes: '' })}</span>)}
        </Box>
      </Box>
      {weekdays.map((day) => {
        const hours = value.find((d) => d.day === day)
        const name = dayName(day)
        return (
          <Box key={day} sx={{
            display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr) auto', md: wide }, alignItems: 'center', columnGap: { xs: 1, md: 2.5 },
            minHeight: 56, borderTop: 1, borderColor: 'divider',
          }}>
            <Box component="label" sx={{ display: 'flex', alignItems: 'center', gap: 1, minHeight: 44, minWidth: 0, cursor: 'pointer' }}>
              <Switch size="small" checked={hours !== undefined} onChange={(_, on) => onChange(withDay(value, day, on))} slotProps={{ input: { 'aria-label': name } }} />
              <Typography component="span" variant="body2" sx={{ whiteSpace: 'nowrap', fontWeight: hours ? 600 : 400, color: hours ? 'text.primary' : 'text.secondary' }}>{name}</Typography>
            </Box>
            {hours ? (
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: { xs: 'flex-end', md: 'flex-start' }, gap: 1, typography: 'body2', color: 'text.secondary' }}>
                <Input type="time" aria-label={t('Opens at, {{day}}', { day: name })} value={hours.opens}
                  onChange={(e) => onChange(withHours(value, day, { opens: e.target.value }))} sx={time} />
                <span>{t('to')}</span>
                <Input type="time" aria-label={t('Closes at, {{day}}', { day: name })} value={hours.closes}
                  onChange={(e) => onChange(withHours(value, day, { closes: e.target.value }))} sx={time} />
              </Box>
            ) : (
              <Typography variant="body2" sx={{ color: 'text.secondary', textAlign: { xs: 'right', md: 'left' } }}>{closedLabel}</Typography>
            )}
            <Box aria-hidden sx={{ display: { xs: 'none', md: 'block' }, position: 'relative', height: 16, borderRadius: 0.75, overflow: 'hidden', bgcolor: 'action.hover' }}>
              {hours && barOf(hours.opens, hours.closes).map((piece) => (
                <Box key={piece.left} sx={{ position: 'absolute', top: 0, bottom: 0, left: `${piece.left}%`, width: `${piece.width}%`, borderRadius: 0.75, bgcolor: 'primary.main' }} />
              ))}
            </Box>
          </Box>
        )
      })}
    </Box>
  )
}
