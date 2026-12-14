import Grid from '@mui/material/Grid'
import type { GridProps } from '@mui/material/Grid'
import type { ReactElement, ReactNode } from 'react'

export type RowProps = Pick<GridProps, 'spacing' | 'rowSpacing' | 'columnSpacing'> & {
  children: ReactNode
  component?: 'div' | 'dl' | 'ul'
  alignItems?: 'center' | 'flex-start'
  autoColumns?: { minWidth: number; mode?: 'auto-fit' | 'auto-fill' }
}

export function Row({ children, component = 'div', spacing = 2, rowSpacing, columnSpacing, alignItems, autoColumns }: RowProps): ReactElement {
  const listSx = component === 'div' ? undefined : { m: 0, p: 0, listStyle: 'none' }
  const autoColumnsSx = autoColumns && {
    display: 'grid',
    gridTemplateColumns: `repeat(${autoColumns.mode ?? 'auto-fit'}, minmax(min(100%, ${autoColumns.minWidth}px), 1fr))`,
  }

  return (
    <Grid component={component} role={component === 'ul' ? 'list' : undefined}
      container spacing={spacing} rowSpacing={rowSpacing} columnSpacing={columnSpacing}
      sx={{ width: '100%', alignItems, ...listSx, ...autoColumnsSx }}>
      {children}
    </Grid>
  )
}
