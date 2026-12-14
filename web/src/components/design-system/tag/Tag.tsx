import Box from '@mui/material/Box'
import type { ReactElement, ReactNode } from 'react'

export type TagProps = { children: ReactNode }

/** A word that sorts something, such as its category, with no state in it. */
export function Tag({ children }: TagProps): ReactElement {
  return (
    <Box component="span" sx={{ display: 'inline-block', whiteSpace: 'nowrap', borderRadius: 0.75, border: 1, borderColor: 'divider', px: 0.75, typography: 'caption', color: 'text.secondary' }}>
      {children}
    </Box>
  )
}
