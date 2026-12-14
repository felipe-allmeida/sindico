import type { ReactElement } from 'react'
import Box from '@mui/material/Box'

type StepProps = {
  done: boolean
  label: string
}

/** One moment of the request: a filled dot when it happened, an empty one while it is still to come. */
export function Step({ done, label }: StepProps): ReactElement {
  return (
    <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, typography: 'body2', color: done ? undefined : 'text.secondary' }}>
      <Box component="span" aria-hidden
        sx={{ mt: 0.75, width: 10, height: 10, flex: 'none', borderRadius: '50%', border: 1, borderColor: done ? 'success.main' : 'divider', bgcolor: done ? 'success.main' : undefined }} />
      <span>{label}</span>
    </Box>
  )
}
