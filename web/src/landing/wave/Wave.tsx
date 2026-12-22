import Box from '@mui/material/Box'
import type { ReactElement } from 'react'
import type { WaveName } from './shapes'
import { stillWave } from './styles'

type WaveProps = {
  name: WaveName
  /** Where the wave may start, from the top of its box, so it stays away from the title. */
  top?: string
}

/** The wave of colour behind a card or a part of the page. The box around it takes `waveBox`; startWaves draws it. */
export function Wave({ name, top = '0' }: WaveProps): ReactElement {
  return (
    <Box aria-hidden sx={{
      position: 'absolute', inset: 0, top, zIndex: -1, pointerEvents: 'none',
      ...(top !== '0' && { maskImage: 'linear-gradient(transparent, black 35%)' }),
      '&:has([hidden])': { background: stillWave },
      '@media (scripting: none)': { background: stillWave },
    }}>
      <Box component="canvas" data-landing-wave={name} sx={{ display: 'block', width: '100%', height: '100%', '&[hidden]': { display: 'none' } }} />
    </Box>
  )
}
