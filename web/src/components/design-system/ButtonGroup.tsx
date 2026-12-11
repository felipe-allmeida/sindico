import MuiButtonGroup from '@mui/material/ButtonGroup'
import type { ButtonGroupProps as MuiButtonGroupProps } from '@mui/material/ButtonGroup'
import type { ReactElement, ReactNode } from 'react'

export type ButtonGroupProps = Pick<MuiButtonGroupProps, 'color' | 'disabled' | 'fullWidth' | 'orientation' | 'size' | 'variant'> & {
  label: string
  children: ReactNode
}

export function ButtonGroup({ label, ...props }: ButtonGroupProps): ReactElement {
  return <MuiButtonGroup {...props} aria-label={label} />
}
