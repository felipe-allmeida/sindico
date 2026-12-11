import MenuItem from '@mui/material/MenuItem'
import MuiTextField from '@mui/material/TextField'
import type { TextFieldProps as MuiTextFieldProps } from '@mui/material/TextField'
import type { ReactElement } from 'react'
import type { TextFieldProps } from './TextField'

export type SelectProps = Pick<
  TextFieldProps,
  | 'id' | 'label' | 'name' | 'value' | 'defaultValue' | 'onBlur'
  | 'helperText' | 'error' | 'disabled' | 'required' | 'fullWidth' | 'variant'
> & Pick<MuiTextFieldProps, 'size'> & {
  options: readonly { value: string; label: string; disabled?: boolean }[]
  onChange?: (value: string) => void
}

export function Select({ options, value, defaultValue, onChange, fullWidth = true, ...props }: SelectProps): ReactElement {
  return (
    <MuiTextField
      {...props}
      select
      fullWidth={fullWidth}
      value={value}
      defaultValue={value === undefined ? defaultValue ?? '' : undefined}
      slotProps={{ select: { onChange: (event) => onChange?.(String(event.target.value)) } }}
    >
      {options.map((option) => (
        <MenuItem key={option.value} value={option.value} disabled={option.disabled}>
          {option.label}
        </MenuItem>
      ))}
    </MuiTextField>
  )
}
