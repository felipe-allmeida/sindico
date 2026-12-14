import MenuItem from '@mui/material/MenuItem'
import MuiTextField from '@mui/material/TextField'
import type { TextFieldProps as MuiTextFieldProps } from '@mui/material/TextField'
import { useId } from 'react'
import type { ReactElement } from 'react'
import { hasLabelHelperText, Label } from '../label/Label'
import type { TextFieldProps } from '../text-field/TextField'

export type SelectProps = Pick<
  TextFieldProps,
  | 'id' | 'label' | 'name' | 'value' | 'defaultValue' | 'onBlur'
  | 'helperText' | 'error' | 'disabled' | 'required' | 'fullWidth' | 'variant'
> & Pick<MuiTextFieldProps, 'size'> & {
  options: readonly { value: string; label: string; disabled?: boolean }[]
  onChange?: (value: string) => void
}

export function Select({
  id, label, helperText, disabled, error, required,
  options, value, defaultValue, onChange, fullWidth = true, size = 'small', ...props
}: SelectProps): ReactElement {
  const generatedId = `select-${useId()}`
  const inputId = id || generatedId
  const labelId = `${inputId}-label`
  const helperTextId = hasLabelHelperText(helperText) ? `${inputId}-helper-text` : undefined

  return (
    <Label
      labelId={labelId}
      label={label}
      helperText={helperText}
      helperTextId={helperTextId}
      disabled={disabled}
      error={error}
      required={required}
      fullWidth={fullWidth}
    >
      <MuiTextField
        {...props}
        id={inputId}
        select
        hiddenLabel
        fullWidth={fullWidth}
        size={size}
        disabled={disabled}
        error={error}
        required={required}
        value={value}
        defaultValue={value === undefined ? defaultValue ?? '' : undefined}
        slotProps={{
          select: {
            labelId,
            'aria-describedby': helperTextId,
            onChange: (event) => onChange?.(String(event.target.value)),
          },
        }}
      >
        {options.map((option) => (
          <MenuItem key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
          </MenuItem>
        ))}
      </MuiTextField>
    </Label>
  )
}
