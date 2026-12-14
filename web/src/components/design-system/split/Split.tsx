import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import type { ReactElement, ReactNode } from 'react'

export type SplitProps = {
  side?: 'left' | 'right'
  /** The narrow column. */
  aside: ReactNode
  children: ReactNode
}

/** Two columns on a wide screen, the narrow one on the side named, and one column on a phone. */
export function Split({ side = 'right', aside, children }: SplitProps): ReactElement {
  return (
    <Box sx={{
      display: 'grid', alignItems: 'start', gap: 1.5,
      gridTemplateColumns: { lg: side === 'left' ? 'minmax(0,400px) minmax(0,1fr)' : 'minmax(0,1fr) minmax(0,400px)' },
    }}>
      {side === 'left' && aside}
      <Stack spacing={1.5} sx={{ minWidth: 0 }}>{children}</Stack>
      {side === 'right' && aside}
    </Box>
  )
}
