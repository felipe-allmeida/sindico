import MuiAppBar from '@mui/material/AppBar'
import type { AppBarProps as MuiAppBarProps } from '@mui/material/AppBar'
import Toolbar from '@mui/material/Toolbar'
import type { ReactElement, ReactNode } from 'react'

export type AppBarProps = Pick<MuiAppBarProps, 'color' | 'position'> & {
  label?: string
  children: ReactNode
}

export function AppBar({ label, children, ...props }: AppBarProps): ReactElement {
  return (
    <MuiAppBar {...props} aria-label={label}>
      <Toolbar>{children}</Toolbar>
    </MuiAppBar>
  )
}
