import Box from '@mui/material/Box'
import { useId, type ReactElement } from 'react'

/** The blocks of the drawing, as x, y, width and height on a canvas of 800 by 900. */
const buildings = [[40, 380, 170, 520], [230, 250, 200, 650], [455, 330, 150, 570], [620, 420, 190, 480]] as const

/** The windows of each block: the columns, the rows, the size, and which are lit (1) or dim (0), row by row. */
const windows = [
  { xs: [260, 300, 340, 380], ys: [290, 340, 390, 440], w: 22, h: 16, lit: [[1, 0, 1, 0], [0, 1, 0, 1], [1, 1, 0, 0], [0, 0, 1, 1]] },
  { xs: [70, 110, 150], ys: [420, 465], w: 20, h: 14, lit: [[1, 0, 1], [0, 1, 0]] },
  { xs: [480, 520, 560], ys: [370, 415], w: 20, h: 14, lit: [[1, 0, 1], [0, 1, 1]] },
  { xs: [650, 690, 730], ys: [460], w: 20, h: 14, lit: [[1, 0, 1]] },
] as const

/**
 * Buildings at dusk, drawn to fill the panel beside the sign-in. It only decorates, so screen readers skip it.
 * @remarks The colours are the shades of the menu and of the brand in the theme, so the drawing follows the light and the
 * dark scheme. The status colours (green, yellow, red) are left to what they mean.
 */
export function BuildingsArt(): ReactElement {
  const sky = `sky-${useId().replace(/[^\w-]/g, '')}`
  return (
    <Box component="svg" aria-hidden viewBox="0 0 800 900" preserveAspectRatio="xMidYMid slice"
      sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
      <defs>
        <linearGradient id={sky} x1="0" y1="0" x2="0" y2="1">
          <Box component="stop" offset="0.45" sx={{ stopColor: (t) => t.vars?.palette.rail.soft }} />
          <Box component="stop" offset="1" sx={{ stopColor: (t) => t.vars?.palette.primary.main }} />
        </linearGradient>
      </defs>
      <rect width="800" height="900" fill={`url(#${sky})`} />
      <Box component="circle" cx="640" cy="330" r="60" opacity="0.5" sx={{ fill: (t) => t.vars?.palette.rail.contrastText }} />
      <Box component="g" sx={{ fill: (t) => t.vars?.palette.rail.main }}>
        {buildings.map(([x, y, width, height]) => <rect key={x} x={x} y={y} width={width} height={height} />)}
      </Box>
      <Box component="g" sx={{ fill: (t) => t.vars?.palette.rail.contrastText }}>
        {windows.flatMap(({ xs, ys, w, h, lit }) => ys.flatMap((y, row) => xs.map((x, column) => (
          <rect key={`${x}-${y}`} x={x} y={y} width={w} height={h} opacity={lit[row]![column] ? 0.85 : 0.25} />
        ))))}
      </Box>
    </Box>
  )
}
