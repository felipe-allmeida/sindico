import Box from '@mui/material/Box'
import { keyframes } from '@mui/material/styles'
import { useState, type ReactElement } from 'react'
import { condoPhotos } from './signInPhotos'

export type CondoPhotosProps = {
  /** How many times the photo changed since the page opened. Each step brings the next photo. */
  turn: number
  /** On a phone: one photo for the visit, so the others are not fetched. */
  still?: boolean
}

const motion = '@media (prefers-reduced-motion: no-preference)'
const pass = '1400ms cubic-bezier(0.7, 0, 0.2, 1) both'
// The frame of the new photo crosses the whole panel while the photo inside it crosses less, and the old one gives
// way slower still: the three speeds are what makes it look deep.
const frameIn = keyframes({ from: { transform: 'translateX(100%)' }, to: { transform: 'translateX(0)' } })
const photoIn = keyframes({ from: { transform: 'translateX(-65%)' }, to: { transform: 'translateX(0)' } })
const frameOut = keyframes({ from: { transform: 'translateX(0)' }, to: { transform: 'translateX(-25%)' } })
const drift = keyframes({ from: { transform: 'scale(1.14) translate(2.5%, 1.5%)' }, to: { transform: 'scale(1.04) translate(-1%, -1%)' } })

/**
 * Photos of residential buildings that fill the panel beside the sign-in and pass one after the other in parallax. They
 * only decorate, so screen readers skip them.
 * @remarks It starts at a photo drawn at random. The next photo is fetched ahead, out of sight, so it is ready when its
 * turn comes. When the device asks for less motion, one photo takes the place of the other and nothing slides or drifts.
 */
export function CondoPhotos({ turn, still = false }: CondoPhotosProps): ReactElement {
  const [first] = useState(() => Math.floor(Math.random() * condoPhotos.length))
  const shown = still ? [turn] : [turn - 1, turn, turn + 1].filter((n) => n >= 0)
  return (
    <Box aria-hidden data-testid="condo-photos" sx={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
      {shown.map((n) => {
        const photo = condoPhotos[(first + n) % condoPhotos.length]!
        const entering = n === turn && turn > 0
        return (
          <Box key={n} sx={{
            position: 'absolute', inset: 0, overflow: 'hidden', visibility: n > turn ? 'hidden' : 'visible',
            [motion]: { animation: entering ? `${frameIn} ${pass}` : n < turn ? `${frameOut} ${pass}` : undefined },
          }}>
            <Box sx={{ width: '100%', height: '100%', [motion]: { animation: entering ? `${photoIn} ${pass}` : undefined } }}>
              <Box component="img" alt="" src={photo.large} srcSet={`${photo.small} 800w, ${photo.large} 1400w`} sizes="(min-width: 768px) 60vw, 100vw"
                fetchPriority={n > turn ? 'low' : 'auto'}
                sx={{
                  width: '100%', height: '100%', maxWidth: 'none', objectFit: 'cover', objectPosition: photo.focus,
                  [motion]: { animation: n > turn ? undefined : `${drift} 14s ease-out both` },
                }} />
            </Box>
          </Box>
        )
      })}
    </Box>
  )
}
