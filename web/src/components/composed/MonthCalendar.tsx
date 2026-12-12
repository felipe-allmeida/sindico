import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { calendarWeeks, fullDate, monthName, shiftMonth } from '../../lib/dates'
import { Button } from '../base/Button'
import { cx } from '../../lib/cx'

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
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <Button variant="ghost" onClick={() => onMonth(shiftMonth(month, -1))} aria-label={t('Previous month')}>‹</Button>
        <h3 className="text-title font-semibold first-letter:uppercase" aria-live="polite">{monthName(month)}</h3>
        <Button variant="ghost" onClick={() => onMonth(shiftMonth(month, 1))} aria-label={t('Next month')}>›</Button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-caption font-semibold text-muted" aria-hidden="true">
        {weekdays.map((d) => <span key={d}>{d}</span>)}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {calendarWeeks(month).flat().map((day, index) => {
          if (day === '') return <span key={`pad-${index}`} />
          const m = marks[day] ?? noMarks
          return (
            <button key={day} type="button" onClick={() => onSelect(day)} aria-pressed={day === selected} aria-label={describe(day, m)}
              className={cx(
                'flex min-h-14 flex-col items-start gap-0.5 rounded-field border p-1.5 text-left text-caption leading-tight transition sm:min-h-20',
                day === selected ? 'border-ink ring-1 ring-ink' : 'border-line hover:border-muted',
                day < today && 'opacity-50',
              )}>
              <span className={cx('text-small font-semibold', day === today && 'underline underline-offset-4')}>{Number(day.slice(8))}</span>
              {m.draw && <Mark dot="bg-ink" text={t('Draw')} />}
              {m.conflicts > 0 && <Mark dot="bg-danger" text={t('Conflict')} className="text-danger" />}
              {m.confirmed > 0 && <Mark dot="bg-good" text={t('{{count}} confirmed', { count: m.confirmed })} />}
              {m.waiting > 0 && <Mark dot="bg-warn" text={t('{{count}} waiting', { count: m.waiting })} />}
            </button>
          )
        })}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-caption text-muted">
        <li><Mark dot="bg-good" text={t('Confirmed')} always /></li>
        <li><Mark dot="bg-warn" text={t('Waiting for approval')} always /></li>
        <li><Mark dot="bg-danger" text={t('More than one request for the same slot')} always /></li>
        <li><Mark dot="bg-ink" text={t('Given by a draw')} always /></li>
      </ul>
    </div>
  )
}

function Mark({ dot, text, className, always = false }: { dot: string; text: string; className?: string; always?: boolean }) {
  return (
    <span className={cx('flex items-center gap-1', className)}>
      <span className={cx('size-2 shrink-0 rounded-full', dot)} />
      <span className={cx('truncate', !always && 'hidden sm:inline')}>{text}</span>
    </span>
  )
}
