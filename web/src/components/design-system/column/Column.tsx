import Grid from '@mui/material/Grid'
import type { ReactElement, ReactNode } from 'react'

type ColumnSpan = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12

export type ColumnProps = {
  children: ReactNode
  xs?: ColumnSpan
  sm?: ColumnSpan
  md?: ColumnSpan
  lg?: ColumnSpan
  xl?: ColumnSpan
}

export function Column({ children, xs = 12, sm, md, lg, xl }: ColumnProps): ReactElement {
  return <Grid size={{ xs, sm, md, lg, xl }}>{children}</Grid>
}
