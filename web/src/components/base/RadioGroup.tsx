import FormControlLabel from '@mui/material/FormControlLabel'
import MuiRadioGroup from '@mui/material/RadioGroup'
import Radio from '@mui/material/Radio'
import type { ReactElement } from 'react'

export type RadioGroupProps<T extends string> = {
  name: string
  value: T
  onChange: (value: T) => void
  /** Each choice as its value and its label. */
  options: readonly (readonly [T, string])[]
}

/** One choice among a few, all in sight. */
export function RadioGroup<T extends string>({ name, value, onChange, options }: RadioGroupProps<T>): ReactElement {
  return (
    <MuiRadioGroup row name={name} value={value} onChange={(event) => onChange(event.target.value as T)} sx={{ columnGap: 2.5 }}>
      {options.map(([option, label]) => (
        <FormControlLabel key={option} value={option} label={label} control={<Radio size="small" />} sx={{ ml: -1, mr: 0 }} />
      ))}
    </MuiRadioGroup>
  )
}
