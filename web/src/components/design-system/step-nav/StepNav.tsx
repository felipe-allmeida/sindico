import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { Icon } from '../icon/Icon'

/** One of the two arrows: what it goes to, said to a screen reader, and whether there is anything that way. */
export type StepNavArrow = { label: string; onClick: () => void; disabled?: boolean }

export type StepNavProps = {
  /** What the arrows walk through, said to a screen reader, such as "Year" or "Month". */
  label: string
  /** Where it is now, between the arrows, such as 2026 or "dezembro de 2026". */
  value: string
  previous: StepNavArrow
  next: StepNavArrow
  /** On a phone, takes the whole width as a box of its own, the value in the middle and an arrow at each end. */
  fill?: boolean
}

/**
 * Walks one step back or forward through something in order, such as the years of the deadlines or the months of the
 * commitments: an arrow, where it is now, an arrow.
 * @remarks Each arrow is at least 44px wide and high, the size a finger needs.
 */
export function StepNav({ label, value, previous, next, fill = false }: StepNavProps): ReactElement {
  const arrow = { width: 44, height: 44, color: 'primary.main' } as const
  return (
    <Box component="nav" aria-label={label} sx={(theme) => ({
      display: 'flex', alignItems: 'center', gap: 0.5, minWidth: 0,
      ...(fill ? { [theme.breakpoints.down('md')]: { width: '100%', justifyContent: 'space-between', border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'background.paper', px: 0.5, py: 0.25 } } : {}),
    })}>
      <IconButton aria-label={previous.label} disabled={previous.disabled} onClick={previous.onClick} sx={arrow}><Icon name="Back" size={22} /></IconButton>
      <Typography component="b" variant="title" aria-live="polite" sx={{ minWidth: 0, px: 0.5, textAlign: 'center', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{value}</Typography>
      <IconButton aria-label={next.label} disabled={next.disabled} onClick={next.onClick} sx={arrow}><Icon name="Chevron" size={22} /></IconButton>
    </Box>
  )
}
