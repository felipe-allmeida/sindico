import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { calendarWeeks, fullDate, monthName, shiftMonth } from '../../../lib/dates'
import { Button } from '../button/Button'

/** What one day of the calendar holds. A mark is shown only when its number is above zero or its text is set. */
export interface DayMarks {
  confirmed: number
  waiting: number
  /** How many days or shifts have more than one booking waiting for them. */
  conflicts: number
  /** The name of the draw that gives the day, or an empty text. */
  draw: string
}

export const noMarks: DayMarks = { confirmed: 0, waiting: 0, conflicts: 0, draw: '' }

/**
 * A month, Monday to Sunday, with what each day holds. Each mark is a dot with a short text beside it on wide
 * screens and in the name of the day for a screen reader, so no state is told by colour alone.
 */
export type MonthCalendarProps = {
  month: string
  onMonth: (month: string) => void
  marks: Record<string, DayMarks>
  selected: string
  onSelect: (day: string) => void
  today: string
}

export function MonthCalendar({ month, onMonth, marks, selected, onSelect, today }: MonthCalendarProps): ReactElement {
  const { t } = useTranslation()
  const weekdays = [t('Mon'), t('Tue'), t('Wed'), t('Thu'), t('Fri'), t('Sat'), t('Sun')]

  function describe(day: string, m: DayMarks) {
    const parts = [
      m.draw && t('draw: {{title}}', { title: m.draw }),
      m.conflicts > 0 && t('{{count}} conflicts', { count: m.conflicts }),
      m.confirmed > 0 && t('{{count}} confirmed', { count: m.confirmed }),
      m.waiting > 0 && t('{{count}} waiting', { count: m.waiting }),
    ].filter(Boolean)
    return `${fullDate(day)}: ${parts.length > 0 ? parts.join(', ') : t('free')}`
  }

  return (
    <Stack spacing={1.5}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
        <Button variant="outlined" color="inherit" onClick={() => onMonth(shiftMonth(month, -1))} aria-label={t('Previous month')}>‹</Button>
        <Typography variant="title" component="h3" aria-live="polite" sx={{ fontWeight: 600, '&::first-letter': { textTransform: 'uppercase' } }}>{monthName(month)}</Typography>
        <Button variant="outlined" color="inherit" onClick={() => onMonth(shiftMonth(month, 1))} aria-label={t('Next month')}>›</Button>
      </Box>
      <Box aria-hidden="true" sx={{ ...week, textAlign: 'center', typography: 'caption', fontWeight: 600, color: 'text.secondary' }}>
        {weekdays.map((d) => <span key={d}>{d}</span>)}
      </Box>
      <Box sx={week}>
        {calendarWeeks(month).flat().map((day, index) => {
          if (day === '') return <span key={`pad-${index}`} />
          const m = marks[day] ?? noMarks
          const chosen = day === selected
          return (
            <ButtonBase key={day} onClick={() => onSelect(day)} aria-pressed={chosen} aria-label={describe(day, m)}
              sx={{
                display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'flex-start', gap: 0.25,
                minHeight: { xs: 56, sm: 80 }, borderRadius: 1, border: 1, p: 0.75, textAlign: 'left', typography: 'caption', lineHeight: 1.25,
                borderColor: chosen ? 'text.primary' : 'divider', boxShadow: chosen ? (th) => `0 0 0 1px ${th.vars?.palette.text.primary}` : undefined,
                opacity: day < today ? 0.5 : 1, '&:hover': chosen ? undefined : { borderColor: 'text.secondary' },
              }}>
              <Typography component="span" variant="body2" sx={{ fontWeight: 600, textDecoration: day === today ? 'underline' : undefined, textUnderlineOffset: 4 }}>
                {Number(day.slice(8))}
              </Typography>
              {m.draw && <Mark dot="text.primary" text={t('Draw')} />}
              {m.conflicts > 0 && <Mark dot="error.main" text={t('Conflict')} color="error.main" />}
              {m.confirmed > 0 && <Mark dot="success.main" text={t('{{count}} confirmed', { count: m.confirmed })} />}
              {m.waiting > 0 && <Mark dot="warning.main" text={t('{{count}} waiting', { count: m.waiting })} />}
            </ButtonBase>
          )
        })}
      </Box>
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexWrap: 'wrap', columnGap: 2, rowGap: 0.5, typography: 'caption', color: 'text.secondary' }}>
        <li><Mark dot="success.main" text={t('Confirmed')} always /></li>
        <li><Mark dot="warning.main" text={t('Waiting for approval')} always /></li>
        <li><Mark dot="error.main" text={t('More than one request for the same slot')} always /></li>
        <li><Mark dot="text.primary" text={t('Given by a draw')} always /></li>
      </Box>
    </Stack>
  )
}

/** Seven columns of the same width, Monday to Sunday. */
const week = { display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 0.5 } as const

function Mark({ dot, text, color, always = false }: { dot: string; text: string; color?: string; always?: boolean }) {
  return (
    <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color, maxWidth: '100%' }}>
      <Box component="span" sx={{ width: 8, height: 8, flexShrink: 0, borderRadius: '50%', bgcolor: dot }} />
      <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: always ? 'inline' : { xs: 'none', sm: 'inline' } }}>{text}</Box>
    </Box>
  )
}
