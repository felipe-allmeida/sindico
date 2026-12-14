import FormControl from '@mui/material/FormControl'
import FormControlLabel from '@mui/material/FormControlLabel'
import FormHelperText from '@mui/material/FormHelperText'
import FormLabel from '@mui/material/FormLabel'
import Radio from '@mui/material/Radio'
import MuiRadioGroup from '@mui/material/RadioGroup'
import type { RadioGroupProps as MuiRadioGroupProps } from '@mui/material/RadioGroup'
import { useId } from 'react'
import type { ReactElement, ReactNode } from 'react'

export type RadioGroupProps = Pick<MuiRadioGroupProps, 'name' | 'onChange' | 'row'> & {
  label: string
  options: readonly { value: string; label: string; disabled?: boolean }[]
  value?: string
  defaultValue?: string
  helperText?: ReactNode
  error?: boolean
  disabled?: boolean
  required?: boolean
}

export function RadioGroup({
  label, options, helperText, error, disabled, required, ...props
}: RadioGroupProps): ReactElement {
  const id = useId()
  const labelId = `${id}-label`
  const helperTextId = helperText == null ? undefined : `${id}-description`

  return (
    <FormControl component="fieldset" fullWidth disabled={disabled} error={error} required={required}>
      <FormLabel component="legend" id={labelId}>{label}</FormLabel>
      <MuiRadioGroup
        {...props}
        aria-labelledby={labelId}
        aria-describedby={helperTextId}
        aria-invalid={error}
        aria-required={required}
      >
        {options.map((option) => (
          <FormControlLabel
            key={option.value}
            value={option.value}
            label={option.label}
            required={false}
            disabled={disabled || option.disabled}
            control={<Radio slotProps={{ input: { required } }} />}
            sx={{ ml: 0, minWidth: 0, overflowWrap: 'anywhere' }}
          />
        ))}
      </MuiRadioGroup>
      {helperTextId && <FormHelperText id={helperTextId}>{helperText}</FormHelperText>}
    </FormControl>
  )
}
