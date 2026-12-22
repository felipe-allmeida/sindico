import Box from '@mui/material/Box'
import type { ReactElement, ReactNode } from 'react'
import type { AccentName } from '../theme/theme'
import type { ArticleId } from './pages'
import { stillWave } from './wave/styles'

const colour = (name: string) => `var(--mui-palette-${name})`
const paper = colour('background-paper')
const line = colour('divider')
const ink = colour('accent-black-main')
const blue = colour('accent-blue-main')
const lightBlue = colour('accent-blue-glow')
const violet = colour('accent-violet-main')
const lightViolet = colour('accent-violet-glow')
const cyan = colour('accent-cyan-main')
const lightCyan = colour('accent-cyan-glow')
const orange = colour('accent-orange-glow')
const grey = colour('idle')

/** The drawing of each article and the colour behind it, one for each subject of the list. */
const covers: Record<ArticleId, { tint: AccentName; drawing: ReactElement }> = {
  managerCost: { tint: 'blue', drawing: <PriceDrawing /> },
  replaceManager: { tint: 'blue', drawing: <ReplaceDrawing /> },
  managerKind: { tint: 'blue', drawing: <KindDrawing /> },
  assembly: { tint: 'cyan', drawing: <VoteDrawing /> },
  accounts: { tint: 'cyan', drawing: <AccountsDrawing /> },
  obligations: { tint: 'violet', drawing: <DeadlinesDrawing /> },
  renovation: { tint: 'violet', drawing: <RenovationDrawing /> },
  noiseFine: { tint: 'violet', drawing: <NoiseDrawing /> },
}

/** The picture of an article, in its card and at its top. It only decorates: the title beside it says the same. */
export function ArticleCover({ article }: { article: ArticleId }): ReactElement {
  const { tint, drawing } = covers[article]
  return (
    <Box aria-hidden sx={{
      aspectRatio: '2 / 1', overflow: 'hidden', background: stillWave, backgroundBlendMode: 'multiply',
      bgcolor: `color-mix(in srgb, var(--mui-palette-accent-${tint}-glow) 26%, white)`,
    }}>
      <Box component="svg" viewBox="0 0 480 240" focusable="false" sx={{ display: 'block', width: '100%', height: '100%' }}>{drawing}</Box>
    </Box>
  )
}

type Place = { x: number; y: number }

/** A building with its windows and door; the place is its top left corner. */
function Building({ x, y, floors, fill }: Place & { floors: number; fill: string }): ReactElement {
  const height = floors * 30 + 40
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width="104" height={height} rx="8" fill={fill} />
      {Array.from({ length: floors * 3 }, (_, index) => (
        <rect key={index} x={14 + (index % 3) * 28} y={16 + Math.floor(index / 3) * 30} width="20" height="18" rx="3" fill={index % 4 === 1 ? lightCyan : paper} />
      ))}
      <rect x="40" y={height - 26} width="24" height="26" rx="3" fill={paper} />
    </g>
  )
}

/** A person from the chest up; the place is the middle of the head. */
function Person({ x, y, fill, size = 1 }: Place & { fill: string; size?: number }): ReactElement {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`} fill={fill}>
      <circle r="20" />
      <path d="M-36 72V62a36 36 0 0 1 72 0v10z" />
    </g>
  )
}

/** A sheet of paper with lines of text. */
function Sheet({ x, y, width, height, lines, children }: Place & { width: number; height: number; lines: number[]; children?: ReactNode }): ReactElement {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width={width} height={height} rx="8" fill={paper} stroke={line} strokeWidth="2" />
      {lines.map((share, index) => <rect key={index} x="16" y={20 + index * 20} width={(width - 32) * share} height="8" rx="4" fill={index === 0 ? blue : grey} />)}
      {children}
    </g>
  )
}

/** A tick in a circle; the place is its middle. */
function Tick({ x, y, size = 1, fill = blue }: Place & { size?: number; fill?: string }): ReactElement {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <circle r="18" fill={fill} />
      <path d="M-8 0l6 6 11-12" fill="none" stroke={paper} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  )
}

function PriceDrawing(): ReactElement {
  return (
    <>
      <Building x={96} y={42} floors={4} fill={blue} />
      {[2, 4, 6].map((coins, stack) => Array.from({ length: coins }, (_, coin) => (
        <g key={`${stack}-${coin}`} transform={`translate(${254 + stack * 62} ${190 - coin * 16})`}>
          <rect x="-24" y="-4" width="48" height="16" rx="8" fill={violet} />
          <rect x="-24" y="-8" width="48" height="14" rx="7" fill={coin % 2 === 0 ? lightCyan : lightViolet} />
        </g>
      )))}
    </>
  )
}

function ReplaceDrawing(): ReactElement {
  return (
    <>
      <circle cx="136" cy="120" r="70" fill={paper} />
      <circle cx="344" cy="120" r="70" fill={paper} />
      <Person x={136} y={92} fill={grey} />
      <Person x={344} y={92} fill={blue} />
      <g fill="none" stroke={violet} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M218 100h42m-14-14l14 14-14 14" />
        <path d="M262 142h-42m14-14l-14 14 14 14" />
      </g>
      <Tick x={396} y={70} fill={cyan} />
    </>
  )
}

function KindDrawing(): ReactElement {
  return (
    <>
      <rect x="84" y="36" width="144" height="168" rx="12" fill={paper} stroke={line} strokeWidth="2" />
      <rect x="252" y="36" width="144" height="168" rx="12" fill={paper} stroke={line} strokeWidth="2" />
      <Person x={156} y={78} fill={lightBlue} size={0.9} />
      <Person x={324} y={78} fill={violet} size={0.9} />
      <g transform="translate(156 174)">
        <path d="M-24 0L0-22 24 0v18h-48z" fill={blue} stroke={paper} strokeWidth="4" strokeLinejoin="round" />
        <rect x="-6" y="2" width="12" height="14" fill={paper} />
      </g>
      <g transform="translate(324 172)">
        <path d="M-10-12v-8h20v8" fill="none" stroke={ink} strokeWidth="5" strokeLinejoin="round" />
        <rect x="-28" y="-14" width="56" height="34" rx="6" fill={ink} stroke={paper} strokeWidth="3" />
        <rect x="-5" y="-2" width="10" height="8" rx="2" fill={orange} />
      </g>
    </>
  )
}

function VoteDrawing(): ReactElement {
  return (
    <>
      <Person x={98} y={132} fill={lightBlue} />
      <Person x={382} y={132} fill={lightViolet} />
      <g transform="translate(204 34) rotate(-6)">
        <rect width="76" height="100" rx="6" fill={paper} stroke={line} strokeWidth="2" />
        <Tick x={38} y={40} />
      </g>
      <rect x="152" y="112" width="176" height="96" rx="10" fill={cyan} />
      <rect x="140" y="102" width="200" height="22" rx="8" fill={ink} />
      <rect x="190" y="109" width="100" height="7" rx="3.5" fill={paper} />
      <rect x="202" y="152" width="76" height="28" rx="6" fill={lightCyan} />
    </>
  )
}

function AccountsDrawing(): ReactElement {
  return (
    <>
      <Sheet x={110} y={30} width={150} height={184} lines={[0.6, 1, 0.8]}>
        {[34, 56, 44, 74].map((height, index) => (
          <rect key={index} x={18 + index * 30} y={168 - height} width="20" height={height} rx="4" fill={index % 2 === 0 ? lightBlue : blue} />
        ))}
      </Sheet>
      <path d="M286 56h92v136l-11.500-9-11.500 9-11.500-9-11.500 9-11.500-9-11.500 9-11.500-9-11.500 9z" fill={paper} stroke={line} strokeWidth="2" />
      {[1, 0.6, 0.8].map((share, index) => <rect key={index} x="302" y={76 + index * 20} width={60 * share} height="8" rx="4" fill={grey} />)}
      <Tick x={332} y={150} fill={cyan} />
      <g fill="none" stroke={violet} strokeLinecap="round">
        <circle cx="246" cy="138" r="32" strokeWidth="9" />
        <path d="M270 162l28 28" strokeWidth="13" />
      </g>
    </>
  )
}

function DeadlinesDrawing(): ReactElement {
  return (
    <>
      <Building x={78} y={66} floors={3} fill={violet} />
      <rect x="208" y="40" width="194" height="168" rx="12" fill={paper} stroke={line} strokeWidth="2" />
      <path d="M208 76V52a12 12 0 0 1 12-12h170a12 12 0 0 1 12 12v24z" fill={blue} />
      <g stroke={ink} strokeWidth="7" strokeLinecap="round"><path d="M252 30v22" /><path d="M358 30v22" /></g>
      {Array.from({ length: 12 }, (_, index) => (
        <rect key={index} x={226 + (index % 4) * 42} y={92 + Math.floor(index / 4) * 37} width="30" height="26" rx="5" fill={index === 6 ? orange : colour('background-raised')} />
      ))}
      {[0, 1, 4, 5].map((index) => <Tick key={index} x={241 + (index % 4) * 42} y={105 + Math.floor(index / 4) * 37} size={0.6} fill={cyan} />)}
    </>
  )
}

function RenovationDrawing(): ReactElement {
  return (
    <>
      <rect x="92" y="36" width="296" height="172" rx="10" fill={paper} stroke={line} strokeWidth="2" />
      {Array.from({ length: 5 }, (_, row) => Array.from({ length: 3 }, (_unused, brick) => (
        <rect key={`${row}-${brick}`} x={104 + brick * 46 + (row % 2) * 14} y={50 + row * 30} width="40" height="22" rx="3" fill={orange} />
      )))}
      <path d="M256 38h120a10 10 0 0 1 10 10v148a10 10 0 0 1-10 10H256z" fill={lightViolet} />
      <g>
        <path d="M338 86h28v34h-60v26" fill="none" stroke={ink} strokeWidth="7" strokeLinejoin="round" />
        <rect x="226" y="66" width="114" height="40" rx="10" fill={violet} />
        <rect x="296" y="142" width="20" height="60" rx="8" fill={blue} />
      </g>
    </>
  )
}

function NoiseDrawing(): ReactElement {
  return (
    <>
      <Building x={78} y={42} floors={4} fill={violet} />
      <rect x="226" y="66" width="78" height="138" rx="10" fill={ink} />
      <circle cx="265" cy="98" r="15" fill={lightViolet} />
      <circle cx="265" cy="156" r="28" fill={lightViolet} />
      <circle cx="265" cy="156" r="11" fill={ink} />
      <g fill="none" stroke={orange} strokeWidth="8" strokeLinecap="round">
        <path d="M326 108a40 40 0 0 1 0 56" />
        <path d="M350 88a68 68 0 0 1 0 96" />
        <path d="M374 68a96 96 0 0 1 0 136" />
      </g>
      <path d="M398 24a22 22 0 1 0 22 28 18 18 0 0 1-22-28z" fill={orange} />
    </>
  )
}
