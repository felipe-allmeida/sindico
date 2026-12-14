import OutlinedInput from '@mui/material/OutlinedInput'
import type { SxProps, Theme } from '@mui/material/styles'
import type { ComponentProps, ReactElement } from 'react'

export type InputProps = Omit<ComponentProps<'input'>, 'size'> & { sx?: SxProps<Theme> }

/**
 * A line of text in the MUI outline. Every attribute of the input, its ref included, reaches the input itself,
 * so a form library registers it as it would a plain input.
 */
export function Input({ sx, ref, disabled, ...input }: InputProps): ReactElement {
  return (
    <OutlinedInput
      size="small"
      fullWidth
      disabled={disabled}
      error={input['aria-invalid'] === true || input['aria-invalid'] === 'true'}
      inputRef={ref}
      inputProps={input}
      sx={sx}
    />
  )
}
