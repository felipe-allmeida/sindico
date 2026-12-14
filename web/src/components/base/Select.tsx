import NativeSelect from '@mui/material/NativeSelect'
import OutlinedInput from '@mui/material/OutlinedInput'
import type { SxProps, Theme } from '@mui/material/styles'
import type { ComponentProps, ReactElement } from 'react'

export type SelectProps = Omit<ComponentProps<'select'>, 'size'> & { sx?: SxProps<Theme> }

/** A choice in a list that opens, in the MUI outline, with the options of the device. */
export function Select({ sx, ref, disabled, children, ...select }: SelectProps): ReactElement {
  return (
    <NativeSelect
      input={<OutlinedInput size="small" />}
      fullWidth
      disabled={disabled}
      error={select['aria-invalid'] === true || select['aria-invalid'] === 'true'}
      inputRef={ref}
      inputProps={select}
      sx={sx}
    >
      {children}
    </NativeSelect>
  )
}
