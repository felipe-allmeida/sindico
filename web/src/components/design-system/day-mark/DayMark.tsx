import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import type { ReactElement } from 'react'
import { Icon } from '../icon/Icon'

/** How a day of a deadline stands: done with its report, done without it, past its date, the next to do, or planned. */
export type DayMarkState = 'done' | 'noProof' | 'overdue' | 'next' | 'planned'

export type DayMarkProps = {
  state: DayMarkState
  /** The day of the month; left out in a legend, where the mark stands alone. */
  day?: number
  /** What the mark says to a screen reader and on hover, such as the whole date and its state. */
  label?: string
  /** Whether what the mark opens is on the screen now. */
  open?: boolean
  onClick?: () => void
}

/** The sign of each state, so the state never rests on the colour alone. */
const sign = { done: 'check', noProof: 'check', overdue: 'bang', next: null, planned: null } as const

const look = {
  done: { bgcolor: 'success.soft', color: 'success.main', border: 1, borderColor: 'success.soft' },
  noProof: { bgcolor: 'background.paper', color: 'warning.dark', border: 1, borderStyle: 'dashed', borderColor: 'warning.main' },
  overdue: { bgcolor: 'error.main', color: 'error.contrastText', border: 1, borderColor: 'error.main' },
  next: { bgcolor: 'background.paper', color: 'primary.main', border: 2, borderColor: 'primary.main' },
  planned: { bgcolor: 'background.paper', color: 'text.secondary', border: 1, borderColor: 'divider' },
} as const

/**
 * One day of a deadline in the grid of the year: a small box with the day and the sign of its state. With `onClick`
 * it is a button that opens the day; without a day it is the sample of a legend.
 * @remarks Each state has a sign or a border of its own besides the colour: a tick, a tick in a dashed box, an
 * exclamation mark, a thick outline, a thin outline.
 */
export function DayMark({ state, day, label, open = false, onClick }: DayMarkProps): ReactElement {
  const sample = day === undefined
  const sx = {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 0.25, borderRadius: 0.75,
    minWidth: sample ? 18 : 44, height: sample ? 18 : 30, px: sample ? 0 : 0.5,
    typography: 'caption', fontWeight: 600, fontVariantNumeric: 'tabular-nums', lineHeight: 1,
    ...look[state],
    ...(open ? { outline: 2, outlineStyle: 'solid', outlineColor: 'primary.main', outlineOffset: 2 } : {}),
  } as const
  const content = (
    <>
      {sign[state] === 'check' && <Icon name="Check" size={sample ? 12 : 14} />}
      {sign[state] === 'bang' && <Box component="span" aria-hidden="true">!</Box>}
      {!sample && <span>{day}</span>}
    </>
  )
  return onClick
    ? <ButtonBase type="button" aria-label={label} title={label} aria-expanded={open} onClick={onClick} sx={sx}>{content}</ButtonBase>
    : <Box component="span" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} sx={sx}>{content}</Box>
}
