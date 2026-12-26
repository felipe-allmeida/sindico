import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { ReactElement, ReactNode } from 'react'

export type TimelineItem = {
  id: string
  /** What happened, in a few words. */
  title: ReactNode
  /** Who did it and when. */
  detail?: ReactNode
}

export type TimelineProps = {
  /** What the list is, said to a screen reader. */
  label: string
  items: TimelineItem[]
}

/**
 * What happened to something, from the oldest to the newest, each event on a mark of a line that runs down the side.
 * The last mark, where things stand now, is in the colour of the brand.
 */
export function Timeline({ label, items }: TimelineProps): ReactElement {
  return (
    <Box component="ol" aria-label={label} sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column' }}>
      {items.map((item, index) => {
        const last = index === items.length - 1
        return (
          <Box component="li" key={item.id} sx={{ position: 'relative', pl: 2.5, pb: last ? 0 : 1.5 }}>
            {!last && <Box aria-hidden sx={{ position: 'absolute', left: 3.5, top: 14, bottom: -4, width: '1px', bgcolor: 'divider' }} />}
            <Box aria-hidden sx={{ position: 'absolute', left: 0, top: 6, width: 8, height: 8, borderRadius: '50%', bgcolor: last ? 'primary.main' : 'text.disabled' }} />
            <Typography variant="body2" sx={{ fontWeight: 500, overflowWrap: 'anywhere' }}>{item.title}</Typography>
            {item.detail && <Typography variant="caption" sx={{ display: 'block', color: 'text.secondary', overflowWrap: 'anywhere' }}>{item.detail}</Typography>}
          </Box>
        )
      })}
    </Box>
  )
}
