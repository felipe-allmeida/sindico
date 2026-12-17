/**
 * Names the device by its browser and system, such as "Chrome · Android", so the person knows it in the list of remembered
 * devices; empty when the browser says nothing known.
 * @remarks The marks are tried in order: several browsers also carry the marks of others, and the iPhone says it is like a Mac.
 */
export function deviceName(userAgent: string): string {
  const browsers: [RegExp, string][] = [
    [/EdgA?\/|EdgiOS\//, 'Edge'],
    [/OPR\/|OPiOS\//, 'Opera'],
    [/SamsungBrowser\//, 'Samsung Internet'],
    [/Firefox\/|FxiOS\//, 'Firefox'],
    [/Chrome\/|CriOS\//, 'Chrome'],
    [/Safari\//, 'Safari'],
  ]
  const systems: [RegExp, string][] = [
    [/iPhone/, 'iPhone'],
    [/iPad/, 'iPad'],
    [/Android/, 'Android'],
    [/Windows/, 'Windows'],
    [/CrOS/, 'ChromeOS'],
    [/Macintosh|Mac OS X/, 'Mac'],
    [/Linux/, 'Linux'],
  ]
  const first = (list: [RegExp, string][]) => list.find(([mark]) => mark.test(userAgent))?.[1]
  return [first(browsers), first(systems)].filter(Boolean).join(' · ')
}
