import ListSubheader from '@mui/material/ListSubheader'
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
  | 'helperText' | 'error' | 'disabled' | 'required' | 'fullWidth' | 'variant' | 'inputRef'
> & Pick<MuiTextFieldProps, 'size'> & {
  /** The choices in order; those of one group follow each other, under the name of the group. */
  options: readonly { value: string; label: string; disabled?: boolean; group?: string }[]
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
            // An option with no value, such as None, shows its name when chosen.
            displayEmpty: options.some((option) => option.value === ''),
            'aria-describedby': helperTextId,
            onChange: (event) => onChange?.(String(event.target.value)),
          },
        }}
      >
        {options.flatMap((option, index) => [
          ...(option.group !== undefined && option.group !== options[index - 1]?.group
            ? [<ListSubheader key={`group-${option.group}`}>{option.group}</ListSubheader>]
            : []),
          <MenuItem key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
          </MenuItem>,
        ])}
      </MuiTextField>
    </Label>
  )
}
