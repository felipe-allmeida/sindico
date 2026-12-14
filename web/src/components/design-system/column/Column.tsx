import Grid from '@mui/material/Grid'
import type { SxProps, Theme } from '@mui/material/styles'
import type { ReactElement, ReactNode } from 'react'

type ColumnSpan = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12

export type ColumnProps = {
  children: ReactNode
  component?: 'div' | 'li'
  stretch?: boolean
  sx?: SxProps<Theme>
  xs?: ColumnSpan
  sm?: ColumnSpan
  md?: ColumnSpan
  lg?: ColumnSpan
  xl?: ColumnSpan
}

export function Column({ children, component = 'div', stretch = false, sx = [], xs = 12, sm, md, lg, xl }: ColumnProps): ReactElement {
  return (
    <Grid component={component} size={{ xs, sm, md, lg, xl }}
      sx={[stretch && { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)' }, ...[sx].flat()]}>
      {children}
    </Grid>
  )
}
