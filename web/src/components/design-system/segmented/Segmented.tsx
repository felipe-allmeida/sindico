import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import type { ReactElement } from 'react'

export type SegmentedOption<T extends string> = {
  value: T
  label: string
  /** How many things the option holds, beside its name; left out when the number says nothing. */
  count?: number
}

export type SegmentedProps<T extends string> = {
  /** What the options choose, said to a screen reader. */
  label: string
  options: SegmentedOption<T>[]
  value: T
  onChange: (value: T) => void
}

/**
 * A few choices joined in one bar, such as the filters over a list: one is always picked, filled with the accent
 * colour. It fills the width it is given and scrolls sideways when the names do not fit, as on a narrow phone.
 */
export function Segmented<T extends string>({ label, options, value, onChange }: SegmentedProps<T>): ReactElement {
  return (
    <Box role="group" aria-label={label} sx={{
      display: 'flex', minWidth: 0, overflowX: 'auto', scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' },
      border: 1, borderColor: 'divider', borderRadius: 1, bgcolor: 'background.paper',
    }}>
      {options.map((option) => (
        <ButtonBase key={option.value} type="button" aria-pressed={option.value === value} onClick={() => onChange(option.value)} sx={{
          flex: '1 0 auto', gap: 0.5, minHeight: { xs: 44, md: 38 }, px: 1, whiteSpace: 'nowrap',
          typography: 'caption', fontWeight: 600, color: 'text.secondary',
          '& + &': { borderLeft: 1, borderColor: 'divider' },
          '&:hover': { color: 'text.primary' },
          '&[aria-pressed="true"]': { bgcolor: 'primary.main', color: 'primary.contrastText' },
        }}>
          {option.label}{option.count !== undefined && ' '}
          {option.count !== undefined && <Box component="span" sx={{ fontVariantNumeric: 'tabular-nums' }}>{option.count}</Box>}
        </ButtonBase>
      ))}
    </Box>
  )
}
