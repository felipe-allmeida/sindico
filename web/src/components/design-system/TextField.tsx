import MuiTextField from '@mui/material/TextField'
import type { TextFieldProps as MuiTextFieldProps } from '@mui/material/TextField'
import { useId } from 'react'
import type { ReactElement } from 'react'
import { Label } from './Label'

export type TextFieldProps = Pick<
  MuiTextFieldProps,
  | 'id' | 'name' | 'type' | 'autoComplete' | 'placeholder' | 'onChange' | 'onBlur' | 'inputRef'
  | 'helperText' | 'error' | 'disabled' | 'required' | 'fullWidth' | 'multiline' | 'minRows' | 'maxRows'
  | 'variant'
> & {
  label: string
  value?: string
  defaultValue?: string
}

export function TextField({
  id, label, helperText, error, disabled, required, fullWidth = true, ...props
}: TextFieldProps): ReactElement {
  const generatedId = `text-field-${useId()}`
  const inputId = id || generatedId
  const hasHelperText = helperText != null && helperText !== '' && typeof helperText !== 'boolean'
  const helperTextId = hasHelperText ? `${inputId}-helper-text` : undefined

  return (
    <Label
      htmlFor={inputId}
      label={label}
      helperText={helperText}
      helperTextId={helperTextId}
      error={error}
      disabled={disabled}
      required={required}
      fullWidth={fullWidth}
    >
      <MuiTextField
        {...props}
        id={inputId}
        size="small"
        fullWidth={fullWidth}
        hiddenLabel
        error={error}
        disabled={disabled}
        required={required}
        slotProps={{ htmlInput: { 'aria-describedby': helperTextId } }}
      />
    </Label>
  )
}
