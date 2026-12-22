import Box from '@mui/material/Box'
import type { ReactElement } from 'react'
import type { AccentName } from '../theme/theme'

export type PersonLook = {
  shirt: AccentName
  /** How dark the skin is, from 0 to 100. */
  skin: number
  hair: 'long' | 'short' | 'grey'
}

type PersonProps = { look: PersonLook; /** Draws the person down to the waist, with a phone in the hand; without it, only the face, in a circle. */ phone?: boolean }

const mix = (colour: string, share: number, other: string): string => `color-mix(in srgb, var(--mui-palette-${colour}) ${share}%, ${other})`

/** A drawn person, for the pictures that show who takes part. It is hidden from screen readers: the words beside it say who it is. */
export function Person({ look: { shirt, skin, hair }, phone }: PersonProps): ReactElement {
  const face = `color-mix(in srgb, ${mix('accent-orange-glow', 42, 'white')}, ${mix('accent-orange-main', 35, 'black')} ${skin}%)`
  const locks = hair === 'grey' ? 'var(--mui-palette-idle)' : mix('accent-orange-main', 28, 'black')
  const cloth = `var(--mui-palette-accent-${shirt}-glow)`
  const ink = 'var(--mui-palette-rail-main)'
  return (
    <Box component="svg" aria-hidden viewBox={phone ? '8 22 126 178' : '10 22 100 100'} sx={phone
      ? { width: { xs: 96, lg: 126 }, height: 'auto', flex: 'none' }
      : { width: 56, height: 56, borderRadius: 999, bgcolor: `color-mix(in srgb, ${cloth} 35%, white)` }}>
      {hair === 'long' && <path fill={locks} d="M33 64C27 22 93 22 87 64L93 108C80 116 40 116 27 108Z" />}
      <path fill={cloth} d="M16 202C14 134 30 108 60 108S106 134 104 202Z" />
      <path fill={face} d="M51 84H69V108C69 118 51 118 51 108Z" />
      <ellipse fill={face} cx="60" cy="64" rx="23" ry="27" />
      <path fill={locks} d={hair === 'long' ? 'M35 66C34 30 86 30 85 66C80 52 68 47 58 46C50 54 42 56 35 66Z' : 'M35 60C30 26 90 26 85 60C82 50 78 47 72 46C60 49 48 48 41 47C38 50 36 54 35 60Z'} />
      <circle fill={ink} cx="52" cy="67" r="2.2" />
      <circle fill={ink} cx="69" cy="67" r="2.2" />
      <path fill="none" stroke={ink} strokeWidth="2" strokeLinecap="round" d="M54 78C58 82 64 82 68 78" />
      {phone && (
        <>
          <path fill="none" stroke={mix(`accent-${shirt}-glow`, 82, 'black')} strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" d="M92 138L102 178L112 150" />
          <rect fill={ink} stroke="white" strokeWidth="1.5" x="101" y="104" width="24" height="42" rx="5" transform="rotate(8 113 125)" />
          <circle fill={face} cx="112" cy="143" r="10" />
        </>
      )}
    </Box>
  )
}
