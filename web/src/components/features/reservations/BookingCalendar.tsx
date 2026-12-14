import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { calendarWeeks, fullDate, monthName, shiftMonth } from '../../../lib/dates'
import { Button } from '../../design-system/button/Button'
import { Icon } from '../../design-system/icon/Icon'

/** What one day of the calendar holds. */
export interface BookingDay {
  confirmed: number
  waiting: number
  /** Days or shifts that another unit holds or waits for, told to a resident without saying who. */
  taken: number
  /** The name of the draw that gives the day, or an empty text. */
  draw: string
}

export const emptyDay: BookingDay = { confirmed: 0, waiting: 0, taken: 0, draw: '' }

type BookingCalendarProps = {
  month: string
  onMonth: (month: string) => void
  days: Record<string, BookingDay>
  selected: string
  onSelect: (day: string) => void
  today: string
  /** Whether the legend tells about the days other units hold, which only a resident sees that way. */
  showTaken: boolean
}

/** The colour of the outline of a day: yellow while something waits, green when all is confirmed. */
function outline(day: BookingDay) {
  if (day.waiting > 0) return 'warning.main'
  if (day.confirmed > 0) return 'success.main'
  return 'divider'
}

/**
 * A month of bookings, Monday to Sunday. A day with a booking confirmed has a green outline and a day with a request
 * waiting a yellow one; each booking is also a dot, and the name of the day says it all to a screen reader.
 */
export function BookingCalendar({ month, onMonth, days, selected, onSelect, today, showTaken }: BookingCalendarProps): ReactElement {
  const { t } = useTranslation()
  const weekdays = [t('Mon'), t('Tue'), t('Wed'), t('Thu'), t('Fri'), t('Sat'), t('Sun')]

  function describe(day: string, d: BookingDay) {
    const parts = [
      d.draw && t('draw: {{title}}', { title: d.draw }),
      d.confirmed > 0 && t('{{count}} confirmed', { count: d.confirmed }),
      d.waiting > 0 && t('{{count}} waiting', { count: d.waiting }),
      d.taken > 0 && t('{{count}} taken by other units', { count: d.taken }),
    ].filter(Boolean)
    return `${fullDate(day)}: ${parts.length > 0 ? parts.join(', ') : t('free')}`
  }

  return (
    <Stack spacing={1.5}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
        <Typography variant="title" component="h2" aria-live="polite" sx={{ fontWeight: 600, '&::first-letter': { textTransform: 'uppercase' } }}>{monthName(month)}</Typography>
        <Box sx={{ display: 'flex', gap: 0.5 }}>
          <Button variant="outlined" color="inherit" onClick={() => onMonth(shiftMonth(month, -1))} aria-label={t('Previous month')}><Icon name="Back" size={18} /></Button>
          <Button variant="outlined" color="inherit" onClick={() => onMonth(shiftMonth(month, 1))} aria-label={t('Next month')}><Icon name="Chevron" size={18} /></Button>
        </Box>
      </Box>
      <Box aria-hidden="true" sx={{ ...week, textAlign: 'center', typography: 'caption', fontWeight: 600, color: 'text.secondary', textTransform: 'uppercase' }}>
        {weekdays.map((d) => <span key={d}>{d}</span>)}
      </Box>
      <Box sx={week}>
        {calendarWeeks(month).flat().map((day, index) => {
          if (day === '') return <span key={`pad-${index}`} />
          const d = days[day] ?? emptyDay
          const chosen = day === selected
          const dots = [
            ...Array<string>(d.confirmed).fill('success.main'),
            ...Array<string>(d.waiting).fill('warning.main'),
            ...Array<string>(d.taken).fill('text.disabled'),
          ].slice(0, 4)
          return (
            <ButtonBase key={day} onClick={() => onSelect(day)} aria-pressed={chosen} aria-label={describe(day, d)}
              aria-current={day === today ? 'date' : undefined}
              sx={{
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 0.5,
                minHeight: { xs: 44, sm: 52 }, borderRadius: 1, border: d.waiting + d.confirmed > 0 ? 2 : 1, borderColor: outline(d),
                bgcolor: chosen ? 'primary.soft' : 'background.paper', opacity: day < today ? 0.5 : 1,
                '&:hover': { bgcolor: chosen ? 'primary.soft' : 'background.raised' },
              }}>
              <Typography component="span" variant="body2" sx={{
                fontWeight: day === today || chosen ? 700 : 500, lineHeight: 1,
                textDecoration: day === today ? 'underline' : undefined, textDecorationThickness: 2, textUnderlineOffset: 3,
              }}>
                {Number(day.slice(8))}
              </Typography>
              <Box component="span" sx={{ display: 'flex', gap: 0.25, height: 6 }}>
                {dots.map((color, i) => <Box key={i} component="span" sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: color }} />)}
                {d.draw && <Box component="span" sx={{ width: 6, height: 6, borderRadius: '50%', border: 1, borderColor: 'text.primary' }} />}
              </Box>
            </ButtonBase>
          )
        })}
      </Box>
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexWrap: 'wrap', columnGap: 2, rowGap: 0.5, typography: 'caption', color: 'text.secondary' }}>
        <Legend color="success.main" text={t('Confirmed')} />
        <Legend color="warning.main" text={t('Waiting for approval')} />
        {showTaken && <Legend color="text.disabled" text={t('Taken by another unit')} />}
        <li>
          <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
            <Box component="span" sx={{ width: 8, height: 8, borderRadius: '50%', border: 1, borderColor: 'text.primary' }} />
            {t('Given by a draw')}
          </Box>
        </li>
      </Box>
    </Stack>
  )
}

/** Seven columns of the same width, Monday to Sunday. */
const week = { display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 0.5 } as const

function Legend({ color, text }: { color: string; text: string }) {
  return (
    <li>
      <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
        <Box component="span" sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: color }} />
        {text}
      </Box>
    </li>
  )
}
