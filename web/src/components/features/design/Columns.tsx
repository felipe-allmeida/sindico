import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import type { ReactNode } from 'react'

type ColumnsProps = {
  children: ReactNode
}

/** Two columns of pieces on a wide screen. */
export function Columns({ children }: ColumnsProps): ReactElement {
  return <Box sx={{ columnCount: { xl: 2 }, columnGap: 1.5 }}>{children}</Box>
}
