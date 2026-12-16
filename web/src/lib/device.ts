/** Browsers by a mark of their user agent, in the order they are tried: several also carry the marks of others. */
const browsers: [RegExp, string][] = [
  [/EdgA?\/|EdgiOS\//, 'Edge'],
  [/OPR\/|OPiOS\//, 'Opera'],
  [/SamsungBrowser\//, 'Samsung Internet'],
  [/Firefox\/|FxiOS\//, 'Firefox'],
  [/Chrome\/|CriOS\//, 'Chrome'],
  [/Safari\//, 'Safari'],
]

/** Systems by a mark of their user agent, in the order they are tried: the iPhone also says it is like a Mac. */
const systems: [RegExp, string][] = [
  [/iPhone/, 'iPhone'],
  [/iPad/, 'iPad'],
  [/Android/, 'Android'],
  [/Windows/, 'Windows'],
  [/CrOS/, 'ChromeOS'],
  [/Macintosh|Mac OS X/, 'Mac'],
  [/Linux/, 'Linux'],
]

const first = (agent: string, list: [RegExp, string][]) => list.find(([mark]) => mark.test(agent))?.[1]

/**
 * Names the device by its browser and system, such as "Chrome · Android", so the person knows it in the list of remembered
 * devices; empty when the browser says nothing known.
 */
export function deviceName(userAgent: string): string {
  return [first(userAgent, browsers), first(userAgent, systems)].filter(Boolean).join(' · ')
}
