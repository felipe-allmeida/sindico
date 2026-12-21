import brickFrontLarge from '../assets/sign-in/brick-front-1400.webp'
import brickFrontSmall from '../assets/sign-in/brick-front-800.webp'
import goldenBalconiesLarge from '../assets/sign-in/golden-balconies-1400.webp'
import goldenBalconiesSmall from '../assets/sign-in/golden-balconies-800.webp'
import litBalconiesLarge from '../assets/sign-in/lit-balconies-1400.webp'
import litBalconiesSmall from '../assets/sign-in/lit-balconies-800.webp'
import sunsetSkylineLarge from '../assets/sign-in/sunset-skyline-1400.webp'
import sunsetSkylineSmall from '../assets/sign-in/sunset-skyline-800.webp'
import whiteTowerLarge from '../assets/sign-in/white-tower-1400.webp'
import whiteTowerSmall from '../assets/sign-in/white-tower-800.webp'

/** A photo of a building: the file for each width, and the part that stays in view when the panel cuts it. */
type CondoPhoto = { large: string; small: string; focus: string }

/**
 * The photos beside the sign-in, served by the site itself.
 * @remarks All come from Unsplash, whose licence allows commercial use without asking (https://unsplash.com/license).
 */
export const condoPhotos: CondoPhoto[] = [
  // https://unsplash.com/photos/lC6sKVc5lZg, by @regyslima
  { large: sunsetSkylineLarge, small: sunsetSkylineSmall, focus: '50% 88%' },
  // https://unsplash.com/photos/FAhAg0aT6ro, by @thepowercouple
  { large: litBalconiesLarge, small: litBalconiesSmall, focus: '50% 40%' },
  // https://unsplash.com/photos/HDxvXqUJ3BQ, by @dougbagg_
  { large: whiteTowerLarge, small: whiteTowerSmall, focus: '50% 90%' },
  // https://unsplash.com/photos/wpfJ6fi_tqk, by @yaopey
  { large: goldenBalconiesLarge, small: goldenBalconiesSmall, focus: '50% 40%' },
  // https://unsplash.com/photos/5q1KnUjtjaM, by @zarlinaa
  { large: brickFrontLarge, small: brickFrontSmall, focus: '50% 45%' },
]
