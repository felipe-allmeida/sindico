/** A softer text that may cross the wave: darker than the secondary text, by the share given, so it stays easy to read. */
export const textOverWave = (share: number): string => `color-mix(in srgb, var(--mui-palette-text-secondary), var(--mui-palette-text-primary) ${share}%)`

/** What the box around the wave needs to keep it behind its content and inside its corners. */
export const waveBox = { position: 'relative', isolation: 'isolate', overflow: 'hidden' } as const

/** The still picture of the wave, for a browser that cannot draw it. */
export const stillWave = 'url(/app/landing/wave.webp) 100% 100% / 100% 100% no-repeat'
