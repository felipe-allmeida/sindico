import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'

type PieceProps = {
  names: string
  use: string
  children: ReactNode
}

/** One piece of the reference: the components by name, when each is used, and how they look, on a stage of their own. */
export function Piece({ names, use, children }: PieceProps): ReactElement {
  return (
    <Box component="article" sx={{ mb: 1.5, breakInside: 'avoid', overflow: 'hidden', borderRadius: 2, border: 1, borderColor: 'divider', bgcolor: 'background.paper' }}>
      <Stack spacing={1} sx={{ p: 2.5 }}>
        <Box component="h3" sx={{ m: 0, display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
          {names.split(', ').map((name) => (
            <Box component="code" key={name} sx={{ borderRadius: 0.75, bgcolor: 'primary.soft', color: 'primary.main', px: 1, py: 0.25, typography: 'body2', fontFamily: 'monospace', fontWeight: 600 }}>{name}</Box>
          ))}
        </Box>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>{use}</Typography>
      </Stack>
      <Stack spacing={2} sx={{ borderTop: 1, borderColor: 'divider', bgcolor: 'background.default', p: 2.5 }}>{children}</Stack>
    </Box>
  )
}
