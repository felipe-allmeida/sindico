import Typography from '@mui/material/Typography'
import type { ReactElement, ReactNode } from 'react'

export type ErrorNoteProps = { children: ReactNode }

/** What went wrong, read out as soon as it shows. */
export function ErrorNote({ children }: ErrorNoteProps): ReactElement {
  return (
    <Typography role="alert" variant="body2" sx={{ borderRadius: 1, bgcolor: 'error.soft', color: 'error.main', px: 1.5, py: 1, fontWeight: 600 }}>
      {children}
    </Typography>
  )
}
