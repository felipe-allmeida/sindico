import Box from '@mui/material/Box'
import { keyframes } from '@mui/material/styles'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { percentTone } from '../../../lib/labels'
import { toneColor } from '../status-tag/StatusTag'

const ringLength = 2 * Math.PI * 42
const fillRing = keyframes({ from: { strokeDasharray: `0 ${ringLength}` } })

export type RingProps = {
  /** From 0 to 100, or null when there is nothing to measure. */
  percent: number | null
  size?: number
  animate?: boolean
}

/** A share from 0 to 100 drawn as a ring, with the number in the middle. The colour follows percentTone. */
export function Ring({ percent, size = 88, animate = false }: RingProps): ReactElement {
  const stroke = percent === null ? undefined : toneColor[percentTone(percent)]
  return (
    <Box component="span" sx={{ position: 'relative', display: 'inline-grid', placeItems: 'center', flex: 'none', width: size, height: size }}>
      <Box component="svg" viewBox="0 0 100 100" aria-hidden sx={{ position: 'absolute', inset: 0, transform: 'rotate(-90deg)' }}>
        <Box component="circle" cx="50" cy="50" r="42" fill="none" strokeWidth="10" sx={{ stroke: (t) => t.vars?.palette.divider }} />
        {percent !== null && percent > 0 && (
          <Box component="circle" cx="50" cy="50" r="42" fill="none" strokeWidth="10" strokeLinecap="round"
            strokeDasharray={`${(ringLength * Math.min(percent, 100)) / 100} ${ringLength}`} sx={{
              stroke: stroke ? `var(--mui-palette-${stroke.replace('.', '-')})` : undefined,
              ...(animate && {
                '@media (prefers-reduced-motion: no-preference)': { animation: `${fillRing} 900ms ease-out` },
              }),
            }} />
        )}
      </Box>
      <Typography component="b" variant="heading" sx={{ position: 'relative', fontVariantNumeric: 'tabular-nums', lineHeight: 1 }}>
        {percent === null ? '—' : `${percent}%`}
      </Typography>
    </Box>
  )
}
