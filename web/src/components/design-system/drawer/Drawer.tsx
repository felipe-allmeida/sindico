import MuiDrawer from '@mui/material/Drawer'
import type { DrawerProps as MuiDrawerProps } from '@mui/material/Drawer'
import type { ReactElement, ReactNode } from 'react'

export type DrawerProps = Pick<MuiDrawerProps, 'anchor' | 'open' | 'onClose' | 'variant'> & {
  label: string
  children: ReactNode
}

export function Drawer({ label, variant = 'temporary', ...props }: DrawerProps): ReactElement {
  return (
    <MuiDrawer
      {...props}
      variant={variant}
      slotProps={{ paper: { role: variant === 'temporary' ? 'dialog' : 'region', 'aria-label': label } }}
    />
  )
}
