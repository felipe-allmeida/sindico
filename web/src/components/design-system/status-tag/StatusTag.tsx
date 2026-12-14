import Box from '@mui/material/Box'
import type { SxProps, Theme } from '@mui/material/styles'
import type { ReactElement, ReactNode } from 'react'

/** A state, judged: right, attention, failure, or not judged. */
export type Tone = 'good' | 'wait' | 'bad' | 'off'

/** The colours of a state, always next to words and never alone: green is right, yellow attention, red failure. */
export const toneSx: Record<Tone, SxProps<Theme>> = {
  good: { bgcolor: 'success.soft', color: 'success.main' },
  wait: { bgcolor: 'warning.soft', color: 'warning.dark' },
  bad: { bgcolor: 'error.soft', color: 'error.main' },
  off: { border: 1, borderColor: 'divider', color: 'text.secondary' },
}

/** The strong colour of a state, for a mark or a ring; a state not judged has none. */
export const toneColor: Record<Tone, string | undefined> = { good: 'success.main', wait: 'warning.main', bad: 'error.main', off: undefined }

export type StatusTagProps = {
  tone: Tone
  children: ReactNode
}

/** How something stands, in a few words on the colour of its state. */
export function StatusTag({ tone, children }: StatusTagProps): ReactElement {
  return (
    <Box component="span" sx={[{ display: 'inline-block', whiteSpace: 'nowrap', borderRadius: 999, px: 1.25, py: 0.25, typography: 'caption', fontWeight: 600 }, toneSx[tone] as object]}>
      {children}
    </Box>
  )
}
