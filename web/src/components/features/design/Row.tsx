import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import type { ReactNode } from 'react'

type RowProps = {
  children: ReactNode
}

export function Row({ children }: RowProps): ReactElement {
  return <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>{children}</Box>
}
