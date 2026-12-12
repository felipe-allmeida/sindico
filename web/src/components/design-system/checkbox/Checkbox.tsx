import MuiCheckbox from '@mui/material/Checkbox'
import type { CheckboxProps as MuiCheckboxProps } from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'
import type { ReactElement } from 'react'

export type CheckboxProps = Pick<
  MuiCheckboxProps,
  'id' | 'name' | 'value' | 'checked' | 'defaultChecked' | 'onChange' | 'disabled' | 'required' | 'size'
> & {
  label: string
}

export function Checkbox({ label, ...props }: CheckboxProps): ReactElement {
  return (
    <FormControlLabel
      label={label}
      control={<MuiCheckbox {...props} />}
      sx={{ display: 'flex', width: '100%', m: 0, minWidth: 0, overflowWrap: 'anywhere' }}
    />
  )
}
