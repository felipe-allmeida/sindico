/** How a wave is drawn in its box. Sizes are shares of the box. */
export type WaveShape = {
  /** Where the colour goes to, in degrees: 0 is the right, 90 the bottom and 180 the left. */
  angle: number
  /** How far from the middle of the box the colour starts, in the direction it goes. */
  start: number
  /** How much the edge curves; below zero it curves the other way. */
  bend: number
  /** How wide the wave is; without it, the colour goes on to the end of the box. */
  width?: number
  /** The colour at the edge, from 0 (pale cyan) through sky blue and blue to 1 (a bright sky again). */
  from: number
  /** How fast the colour changes from the edge in; below zero it goes back towards cyan. */
  span: number
}

/** The wave of each card and part of the page: all with the same colours, none with the same drawing. */
export const waveShapes = {
  conversations: { angle: 62, start: -0.14, bend: 0.5, from: 0, span: 1.15 },
  accounts: { angle: 18, start: 0.12, bend: -0.7, from: 0.3, span: 1.1 },
  requests: { angle: 142, start: 0, bend: 0.7, from: 0.05, span: 0.8 },
  bookings: { angle: 78, start: 0.02, bend: -0.8, width: 0.42, from: 0.4, span: 1.2 },
  deadlines: { angle: 96, start: 0.02, bend: 0.9, from: 0.52, span: 0.9 },
  report: { angle: 70, start: 0.1, bend: -1.5, from: 0.08, span: 0.8 },
  portfolio: { angle: 128, start: -0.02, bend: -0.6, from: 0.95, span: -1.1 },
  managers: { angle: 72, start: 0.12, bend: 0.5, from: 0, span: 0.95 },
  condos: { angle: 132, start: 0.05, bend: 0.5, from: 0.42, span: 0.9 },
  hub: { angle: 62, start: 0.06, bend: 0.5, from: 0, span: 1.7 },
  closing: { angle: 38, start: 0.06, bend: -0.5, from: 0, span: 1.2 },
} satisfies Record<string, WaveShape>

export type WaveName = keyof typeof waveShapes
