import MuiAlert from '@mui/material/Alert'
import type { AlertProps as MuiAlertProps } from '@mui/material/Alert'
import type { ReactElement } from 'react'

export type AlertProps = Pick<
  MuiAlertProps,
  'children' | 'severity' | 'variant' | 'action' | 'onClose' | 'closeText' | 'role'
>

export function Alert(props: AlertProps): ReactElement {
  return <MuiAlert {...props} />
}
