import Box from '@mui/material/Box'
import type { ReactElement } from 'react'
import type { AccentName } from '../theme/theme'

export type PersonLook = {
  shirt: AccentName
  /** How dark the skin is, from 0 to 100. */
  skin: number
  /** The cut of the hair; `grey` is short, grey hair, with glasses. */
  hair: 'long' | 'bob' | 'curly' | 'short' | 'grey'
  /** Wears an open jacket over a white shirt. */
  jacket?: boolean
  beard?: boolean
}

type PersonProps = {
  look: PersonLook
  /** Draws the person down to the waist, with a phone in the hand. */
  phone?: boolean
  /** Draws the person from the chest up with nothing behind, filling the height of its box. Without this or `phone`, only the face shows, in a circle. */
  bust?: boolean
}

const mix = (colour: string, share: number, other: string): string => `color-mix(in srgb, var(--mui-palette-${colour}) ${share}%, ${other})`
const darker = (colour: string, share: number): string => `color-mix(in srgb, ${colour}, black ${share}%)`

/** The hair behind the head, for the cuts that have some. */
const behind = {
  long: 'M33 62C30 34 44 24 60 24S90 34 87 62C87 80 90 92 95 106C86 113 74 112 60 112S34 113 25 106C30 92 33 80 33 62Z',
  bob: 'M32 62C29 34 44 24 60 24S91 34 88 62C88 74 90 82 92 89C84 95 36 95 28 89C30 82 32 74 32 62Z',
  curly: 'M60 18C70 13 80 18 83 26C93 28 97 38 94 46C100 54 97 65 90 69C88 78 79 80 74 77H46C41 80 32 78 30 69C23 65 20 54 26 46C23 38 27 28 37 26C40 18 50 13 60 18Z',
  short: undefined,
  grey: undefined,
}

/** The hair over the forehead. */
const front = {
  long: 'M38 68C35 42 45 29 61 29S85 42 82 68C80 57 76 48 67 42C61 51 46 55 38 68Z',
  bob: 'M38 66C35 41 45 29 60 29S85 41 82 66C81 60 80 56 78 53C66 55 52 54 44 48C41 54 39 60 38 66Z',
  curly: 'M38 60C34 38 44 26 60 26S86 38 82 60C80 54 78 51 75 50C71 52 67 50 65 47C61 50 56 50 53 47C50 51 46 51 44 51C41 53 39 56 38 60Z',
  short: 'M37 63C32 42 40 30 54 28C62 23 78 26 83 36C87 44 85 55 83 63C81 60 80 55 78 49C69 50 57 48 50 43C46 47 42 49 41 53C40 57 39 61 37 63Z',
  grey: 'M37 63C33 45 39 33 51 31C63 26 79 30 83 42C85 50 84 57 83 63C81 60 80 54 77 48C71 42 63 41 56 42C49 43 44 46 42 51C40 55 39 60 37 63Z',
}

/** A drawn person, for the pictures that show who takes part. It is hidden from screen readers: the words beside it say who it is. */
export function Person({ look: { shirt, skin, hair, jacket, beard }, phone, bust }: PersonProps): ReactElement {
  const face = `color-mix(in srgb, ${mix('accent-orange-glow', 36, 'white')}, ${mix('accent-orange-main', 38, 'black')} ${skin}%)`
  const shade = darker(face, 16)
  const line = darker(face, 48)
  const locks = hair === 'grey' ? mix('idle', 78, 'white') : hair === 'curly' ? mix('accent-orange-main', 14, 'black') : mix('accent-orange-main', 26, 'black')
  const cloth = `var(--mui-palette-accent-${shirt}-glow)`
  const fold = darker(cloth, 20)
  const ink = 'var(--mui-palette-rail-main)'
  const stroke = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const
  return (
    <Box component="svg" aria-hidden viewBox={phone ? '0 12 124 180' : bust ? '4 12 112 124' : '8 16 104 104'} sx={phone
      ? { display: 'block', width: { xs: 104, lg: 132 }, height: 'auto', flex: 'none' }
      : bust ? { display: 'block', height: '100%', maxWidth: '100%' }
        : { width: 56, height: 56, borderRadius: 999, bgcolor: `color-mix(in srgb, ${cloth} 35%, white)` }}>
      {behind[hair] && <path fill={locks} d={behind[hair]} />}
      {/* The body, with the neck over it. */}
      <path fill={cloth} d="M8 204V146C8 122 24 113 47 105H73C96 113 112 122 112 146V204Z" />
      {jacket && (
        <>
          <path fill="white" d="M46 105H74L64 150L60 204L56 150Z" />
          <path fill={fold} d="M46 104L37 109L42 128L49 127L58 168L60 150Z" />
          <path fill={fold} d="M74 104L83 109L78 128L71 127L62 168L60 150Z" />
        </>
      )}
      <path fill={face} d="M50 82H70V103C74 105 74 106 73 107C69 118 51 118 47 107C46 106 46 105 50 103Z" />
      <path fill={shade} d="M50 86H70V95C64 101 55 100 50 94Z" />
      {!jacket && <path {...stroke} stroke={fold} strokeWidth="2.5" d="M46 106C50 120 70 120 74 106" />}
      {/* The head. */}
      <ellipse fill={shade} cx="38.5" cy="67" rx="4" ry="6" />
      <ellipse fill={shade} cx="81.5" cy="67" rx="4" ry="6" />
      <path fill={face} d="M39 56C39 39 48 33 60 33S81 39 81 56V67C81 82 71 92 60 92S39 82 39 67Z" />
      {beard && <path fill={locks} d="M39 64C41 72 45 75 50 75C56 71 64 71 70 75C75 75 79 72 81 64V69C81 85 71 95 60 95S39 85 39 69Z" />}
      <path fill={locks} d={front[hair]} />
      <path {...stroke} stroke={hair === 'grey' ? darker(locks, 25) : locks} strokeWidth="2" d="M46.5 60.5Q50.5 57.5 55 59.5M65 59.5Q69.5 57.5 73.5 60.5" />
      <ellipse fill={ink} cx="51" cy="67" rx="2.1" ry="2.7" />
      <ellipse fill={ink} cx="69" cy="67" rx="2.1" ry="2.7" />
      <path {...stroke} stroke={line} strokeWidth="1.6" opacity="0.6" d="M60.5 68L58.5 74.5H61.5" />
      <g fill="var(--mui-palette-accent-orange-glow)" opacity={beard ? 0 : 0.28 - skin * 0.0022}>
        <circle cx="46.5" cy="75" r="4" />
        <circle cx="73.5" cy="75" r="4" />
      </g>
      <path fill="white" stroke={line} strokeWidth="1.4" strokeLinejoin="round" d="M53.5 79.5Q60 81.5 66.5 79.5Q65 86 60 86T53.5 79.5Z" />
      {hair === 'grey' && (
        <g {...stroke} stroke={ink} strokeWidth="1.6">
          <rect x="43.5" y="61.5" width="14" height="11.5" rx="4.5" />
          <rect x="62.5" y="61.5" width="14" height="11.5" rx="4.5" />
          <path d="M57.5 66Q60 64.5 62.5 66M43.5 65.5L39 64.5M76.5 65.5L81 64.5" />
        </g>
      )}
      {phone && (
        <>
          {/* The far arm hangs beside the body; the near one bends to hold the phone in front of the chest. */}
          <path {...stroke} stroke={fold} strokeWidth="2.5" d="M27 150V200" />
          <path {...stroke} stroke={cloth} strokeWidth="21" d="M101 144L103 184L80 171" />
          <path {...stroke} stroke={fold} strokeWidth="2.5" d="M91 147V165.5L85 162M75 180L98 193" />
          <path {...stroke} stroke={face} strokeWidth="13" d="M78 169L71 162" />
          <g transform="rotate(-10 68 144)">
            <rect fill={ink} stroke="white" strokeWidth="1.5" x="54" y="121" width="27" height="46" rx="5" />
            <circle fill="var(--mui-palette-accent-cyan-glow)" cx="60" cy="127.5" r="2.2" />
            <circle fill="var(--mui-palette-accent-blue-glow)" cx="66" cy="127.5" r="2.2" />
          </g>
          <path {...stroke} stroke={shade} strokeWidth="7.5" d="M81 148L71 149.5M82 155L71 156.5M82 162L72 163.5" />
          <path {...stroke} stroke={face} strokeWidth="6" d="M81 148L71 149.5M82 155L71 156.5M82 162L72 163.5" />
        </>
      )}
    </Box>
  )
}
