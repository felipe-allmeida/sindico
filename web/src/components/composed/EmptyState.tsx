import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactElement, ReactNode } from 'react'

export type EmptyStateProps = {
  children: ReactNode
  /** What fills the list, when the person can do it. */
  action?: ReactNode
}

/** What a list or a card says when it has nothing to show, with what to do about it when there is something. */
export function EmptyState({ children, action }: EmptyStateProps): ReactElement {
  return (
    <Stack spacing={1.5} sx={{ alignItems: 'flex-start' }}>
      <Typography sx={{ color: 'text.secondary' }}>{children}</Typography>
      {action}
    </Stack>
  )
}
