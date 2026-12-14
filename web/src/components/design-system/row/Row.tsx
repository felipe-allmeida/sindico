import Grid from '@mui/material/Grid'
import type { GridProps } from '@mui/material/Grid'
import type { ReactElement, ReactNode } from 'react'

export type RowProps = Pick<GridProps, 'spacing'> & {
  children: ReactNode
}

export function Row({ children, spacing = 2 }: RowProps): ReactElement {
  return (
    <Grid container spacing={spacing} sx={{ width: '100%' }}>
      {children}
    </Grid>
  )
}
