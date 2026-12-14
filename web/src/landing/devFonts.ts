import body from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url'
import heading from '@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2?url'
import type { LandingFonts } from './render'

/** The font files of the landing page while developing, served by Vite; the build points at the copies in dist/app/assets. */
export const devFonts: LandingFonts = { heading, body }
