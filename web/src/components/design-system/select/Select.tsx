import Box from '@mui/material/Box'
import ListSubheader from '@mui/material/ListSubheader'
import MenuItem, { menuItemClasses } from '@mui/material/MenuItem'
import MuiTextField from '@mui/material/TextField'
import type { TextFieldProps as MuiTextFieldProps } from '@mui/material/TextField'
import { useId } from 'react'
import type { ReactElement } from 'react'
import { Icon } from '../icon/Icon'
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
  /** Keeps the label for a screen reader only, for a filter over a list, whose choice already says what it filters. */
  hideLabel?: boolean
}

/** The menu of the field: a box with a line around it, as the other menus of the site, never taller than a few options. */
const menu = { mt: 0.5, maxHeight: 300, borderRadius: 1.5, border: 1, borderColor: 'divider' } as const

/** An option of the menu; the one chosen is in the accent colour, with a tick at the end. */
const optionLook = {
  minHeight: { xs: 44, md: 36 }, gap: 2, justifyContent: 'space-between', typography: 'body2',
  '& [data-tick]': { display: 'flex', visibility: 'hidden' },
  [`&.${menuItemClasses.selected}`]: { color: 'primary.main', fontWeight: 600 },
  [`&.${menuItemClasses.selected} [data-tick]`]: { visibility: 'visible' },
} as const

/**
 * One choice among several, in a menu of the site in place of the menu of the browser: it opens under the field,
 * marks the option chosen and works from the keyboard, with the arrows, Enter and Esc.
 */
export function Select({
  id, label, helperText, disabled, error, required, hideLabel = false,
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
      hidden={hideLabel}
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
            // The field shows the name of the option alone, without the tick it has in the menu.
            renderValue: (chosen) => options.find((option) => option.value === chosen)?.label ?? '',
            MenuProps: { slotProps: { paper: { elevation: 0, sx: menu } } },
            onChange: (event) => onChange?.(String(event.target.value)),
          },
        }}
      >
        {options.flatMap((option, index) => [
          ...(option.group !== undefined && option.group !== options[index - 1]?.group
            ? [<ListSubheader key={`group-${option.group}`}>{option.group}</ListSubheader>]
            : []),
          <MenuItem key={option.value} value={option.value} disabled={option.disabled} sx={optionLook}>
            {option.label}
            <Box component="span" data-tick><Icon name="Check" size={18} /></Box>
          </MenuItem>,
        ])}
      </MuiTextField>
    </Label>
  )
}
