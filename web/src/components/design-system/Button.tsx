import MuiButton from '@mui/material/Button'
import type { ButtonProps as MuiButtonProps } from '@mui/material/Button'
import type { ReactElement } from 'react'

export type ButtonProps = Pick<
  MuiButtonProps,
  | 'children' | 'type' | 'onClick' | 'disabled' | 'loading' | 'variant' | 'color'
  | 'size' | 'fullWidth' | 'startIcon' | 'endIcon' | 'form' | 'name' | 'value' | 'aria-label'
>

export function Button({ type, fullWidth, ...props }: ButtonProps): ReactElement {
  const isFormAction = type === 'submit' || type === 'reset'
  return <MuiButton {...props} type={type} fullWidth={fullWidth ?? (isFormAction || undefined)} sx={{ textTransform: 'none' }} />
}
