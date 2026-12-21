import MuiButton from '@mui/material/Button'
import type { ButtonProps as MuiButtonProps } from '@mui/material/Button'
import type { MouseEventHandler, ReactElement } from 'react'
import { Link as RouterLink } from 'react-router'

export type ButtonProps = Pick<
  MuiButtonProps,
  | 'children' | 'disabled' | 'loading' | 'variant' | 'color'
  | 'size' | 'fullWidth' | 'startIcon' | 'endIcon' | 'aria-label' | 'aria-describedby' | 'aria-pressed' | 'autoFocus'
> & (
  | (Pick<MuiButtonProps, 'type' | 'onClick' | 'form' | 'name' | 'value'> & { to?: never })
  | { to: string; onClick?: MouseEventHandler<HTMLAnchorElement> }
)

export function Button(props: ButtonProps): ReactElement {
  const sx = { textTransform: 'none' }
  if (props.to !== undefined) {
    return <MuiButton {...props} component={RouterLink} sx={sx} />
  }
  const { type, fullWidth, ...buttonProps } = props
  const isFormAction = type === 'submit' || type === 'reset'
  return <MuiButton {...buttonProps} type={type} fullWidth={fullWidth ?? (isFormAction || undefined)} sx={sx} />
}
