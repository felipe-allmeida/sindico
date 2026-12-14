import OutlinedInput from '@mui/material/OutlinedInput'
import type { SxProps, Theme } from '@mui/material/styles'
import type { ComponentProps, ReactElement } from 'react'

export type TextareaProps = Omit<ComponentProps<'textarea'>, 'size'> & { sx?: SxProps<Theme> }

/** Lines of text in the MUI outline, growing with what is written. */
export function Textarea({ sx, ref, disabled, rows = 3, ...textarea }: TextareaProps): ReactElement {
  return (
    <OutlinedInput
      size="small"
      fullWidth
      multiline
      minRows={rows}
      disabled={disabled}
      error={textarea['aria-invalid'] === true || textarea['aria-invalid'] === 'true'}
      inputRef={ref}
      inputProps={textarea}
      sx={sx}
    />
  )
}
