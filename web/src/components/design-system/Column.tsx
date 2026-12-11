import Grid from '@mui/material/Grid'
import type { Breakpoint } from '@mui/material/styles'
import type { ReactElement, ReactNode } from 'react'

type ColumnSpan = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12

export type ColumnProps = {
  children: ReactNode
  span?: ColumnSpan | Partial<Record<Breakpoint, ColumnSpan>>
}

export function Column({ children, span = 12 }: ColumnProps): ReactElement {
  const size = typeof span === 'number' ? span : { xs: 12, ...span }

  return <Grid size={size}>{children}</Grid>
}
