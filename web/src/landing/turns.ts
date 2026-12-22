import { keyframes } from '@mui/material/styles'

/** How long each turn of a drawing lasts, in seconds. */
const turnTime = 3.5
const pop = keyframes({
  'from, to': { opacity: 0, transform: 'translateY(12px) scale(0.94)' },
  '4%, 94%': { opacity: 1, transform: 'none' },
})

/**
 * Runs an animation of a drawing, unless less motion is asked for.
 * @remarks The button of the opening stops it: the script marks the page as paused.
 */
export function moving(animation: string): object {
  return {
    '@media (prefers-reduced-motion: no-preference)': { animation },
    '[data-landing-paused] &': { animationPlayState: 'paused' },
  }
}

/**
 * Brings a piece of a drawing in when its turn comes, and keeps it until the drawing starts over. Without motion, or
 * before the styles load, every piece shows.
 * @param late How many seconds after the start of the turn it comes, for an answer that follows a question.
 */
export function comesIn(turn: number, turns: number, late = 0): object {
  const loop = turns * turnTime
  // The delay is negative, so the drawing is already going on when the page opens.
  return moving(`${pop} ${loop}s ${turn * turnTime + late - loop}s ease-out infinite`)
}

/** Lights a piece of a drawing with a ring during its turn. */
export function lightsUp(turn: number, turns: number): object {
  const share = 100 / turns
  const light = keyframes({
    [`from, ${share}%, to`]: { outlineColor: 'transparent' },
    [`${share * 0.15}%, ${share * 0.85}%`]: { outlineColor: 'var(--mui-palette-accent-cyan-glow)' },
  })
  const loop = turns * turnTime
  return { outline: '3px solid transparent', outlineOffset: 2, ...moving(`${light} ${loop}s ${turn * turnTime - loop}s linear infinite`) }
}
