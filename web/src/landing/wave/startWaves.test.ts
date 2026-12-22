import { beforeEach, describe, expect, it, vi } from 'vitest'
import { startMotion } from '../hero/startMotion'
import { waveShapes } from './shapes'
import { startWaves } from './startWaves'

let frames: FrameRequestCallback[] = []
let seen: IntersectionObserverCallback
let resize: ResizeObserverCallback
let reducedMotion = false
let hasWebGL = true
const drawArrays = vi.fn()
const uniform1f = vi.fn()
const drawImage = vi.fn()

beforeEach(() => {
  frames = []
  reducedMotion = false
  hasWebGL = true
  vi.clearAllMocks()
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback))
  vi.stubGlobal('cancelAnimationFrame', () => { frames = [] })
  vi.stubGlobal('ResizeObserver', class { constructor(callback: ResizeObserverCallback) { resize = callback } observe() {} disconnect() {} })
  vi.stubGlobal('IntersectionObserver', class { constructor(callback: IntersectionObserverCallback) { seen = callback } observe() {} disconnect() {} })
  vi.spyOn(window, 'matchMedia').mockImplementation(() => ({
    matches: reducedMotion, addEventListener: () => {}, removeEventListener: () => {},
  }) as unknown as MediaQueryList)
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(300)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400)
  // jsdom draws nothing, so both kinds of drawing only count what they are asked for. A place is its own name.
  const known: Record<string, unknown> = { drawArrays, uniform1f, getUniformLocation: (_: unknown, name: string) => name }
  const gl = new Proxy(known, { get: (all, name: string) => all[name] ?? (() => ({})) })
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(((kind: string) => (
    kind === '2d' ? { clearRect: () => {}, drawImage } : hasWebGL ? gl : null
  )) as never)
})

function canvases(): HTMLCanvasElement[] {
  return (['accounts', 'requests'] as const).map((name) => {
    const canvas = document.createElement('canvas')
    canvas.dataset.landingWave = name
    return canvas
  })
}

const show = (canvas: Element, isIntersecting: boolean) => seen([{ target: canvas, isIntersecting } as unknown as IntersectionObserverEntry], {} as IntersectionObserver)
const lay = (all: Element[]) => resize(all.map((target) => ({ target }) as unknown as ResizeObserverEntry), {} as ResizeObserver)

describe('waves behind the cards', () => {
  it('no two waves have the same drawing', () => {
    const drawings = Object.values(waveShapes).map((shape) => JSON.stringify(shape))
    expect(new Set(drawings).size).toBe(drawings.length)
  })

  it('draws each wave with its own shape', () => {
    const all = canvases()
    startWaves(all, startMotion(null))

    lay(all)

    expect(drawImage).toHaveBeenCalledTimes(2)
    expect(uniform1f.mock.calls.filter(([name]) => name === 'from').map(([, value]) => value)).toEqual([waveShapes.accounts.from, waveShapes.requests.from])
  })

  it('moves only the waves on the screen', () => {
    const all = canvases()
    const stop = startWaves(all, startMotion(null))
    lay(all)
    drawImage.mockClear()
    expect(frames).toHaveLength(0)

    show(all[1]!, true)
    frames.shift()!(performance.now() + 100)
    expect(drawImage).toHaveBeenCalledTimes(1)

    show(all[1]!, false)
    expect(frames).toHaveLength(0)
    stop()
  })

  it('stands still when the person asked for less motion', () => {
    reducedMotion = true
    const all = canvases()
    startWaves(all, startMotion(null))
    lay(all)
    show(all[0]!, true)

    expect(drawImage).toHaveBeenCalledTimes(2)
    expect(frames).toHaveLength(0)
  })

  it('gives way to the still picture when the browser has no WebGL', () => {
    hasWebGL = false
    const all = canvases()
    startWaves(all, startMotion(null))()

    expect(all.every(({ hidden }) => hidden)).toBe(true)
  })
})
