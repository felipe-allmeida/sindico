import type { ReactElement, ReactNode } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'

/** One way the notice reaches people: how many, by which way, and what is worth knowing about it. */
export type ReachLine = { count: number; label: string; note?: string; action?: ReactNode }

type ReachSummaryProps = {
  title: string
  /** The figure on top, in words, such as "41 of 44 people". */
  total: string
  lines: ReachLine[]
}

/** Who a notice goes to, or went to, in a few words: the total on top, then one line for each way. */
export function ReachSummary({ title, total, lines }: ReachSummaryProps): ReactElement {
  return (
    <Box component="section" aria-label={title}>
      <Typography variant="body2" component="h3" sx={{ fontWeight: 600, mb: 1 }}>{title}</Typography>
      <Typography variant="title" component="p" sx={{ fontWeight: 600, mb: 1.5 }}>{total}</Typography>
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        {lines.map((line) => (
          <Box component="li" key={line.label} sx={{ display: 'grid', gridTemplateColumns: 'minmax(28px, auto) minmax(0, 1fr)', columnGap: 1 }}>
            <Typography component="span" variant="body2" sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{line.count}</Typography>
            <Box component="span" sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 0.25, minWidth: 0 }}>
              <Typography component="span" variant="body2">{line.label}</Typography>
              {line.note && <Typography component="span" variant="caption" sx={{ color: 'text.secondary' }}>{line.note}</Typography>}
              {line.action}
            </Box>
          </Box>
        ))}
      </Box>
    </Box>
  )
}
