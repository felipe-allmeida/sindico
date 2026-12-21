import { render } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ConversationFlow } from './ConversationFlow'
import { startConversationFlow } from './startConversationFlow'
import { startMist } from './startMist'
import { startMotion } from './startMotion'

let frames: FrameRequestCallback[] = []
let seen: IntersectionObserverCallback
let resize: () => void
let reducedMotion = false

beforeEach(() => {
  frames = []
  reducedMotion = false
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback))
  vi.stubGlobal('cancelAnimationFrame', () => { frames = [] })
  vi.stubGlobal('ResizeObserver', class { constructor(callback: () => void) { resize = callback } observe() {} disconnect() {} })
  vi.stubGlobal('IntersectionObserver', class { constructor(callback: IntersectionObserverCallback) { seen = callback } observe() {} disconnect() {} })
  vi.spyOn(window, 'matchMedia').mockImplementation(() => ({
    matches: reducedMotion, addEventListener: () => {}, removeEventListener: () => {},
  }) as unknown as MediaQueryList)
  // jsdom lays nothing out, so the drawing gets a width.
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(460)
})

const scroll = (isIntersecting: boolean) => seen([{ isIntersecting } as IntersectionObserverEntry], {} as IntersectionObserver)

describe('conversations of the opening', () => {
  function start() {
    const { container } = render(<ConversationFlow />)
    const flow = container.querySelector<HTMLElement>('[data-landing-flow]')!
    return { flow, stop: startConversationFlow(flow, startMotion(null)) }
  }

  it('starts with the list full: five messages are rows and the others wait loose', () => {
    const { flow } = start()

    expect(flow).toHaveAttribute('data-flow-ready')
    expect(flow.querySelectorAll('[data-joined]').length).toBeGreaterThanOrEqual(5)
    const shown = [...flow.querySelectorAll<HTMLElement>('[data-flow-message]')].filter((message) => Number(message.style.opacity) > 0)
    expect(shown.some((message) => !message.hasAttribute('data-joined'))).toBe(true)
  })

  it('moves at each frame, rests while out of sight and stops for good', () => {
    const { flow, stop } = start()
    const places = () => [...flow.querySelectorAll<HTMLElement>('[data-flow-message]')].map((message) => message.style.transform).join()
    const before = places()

    frames.shift()!(performance.now() + 1000)
    expect(places()).not.toBe(before)
    scroll(false)
    expect(frames).toHaveLength(0)
    scroll(true)
    expect(frames).toHaveLength(1)
    stop()
    expect(frames).toHaveLength(0)
  })

  it('stands still when the person asked for less motion', () => {
    reducedMotion = true
    const { flow } = start()

    expect(flow).toHaveAttribute('data-flow-ready')
    expect(frames).toHaveLength(0)
  })
})

describe('mist of the opening', () => {
  it('leaves the still mist of the styles when the browser has no WebGL', () => {
    const canvas = document.createElement('canvas')
    vi.spyOn(canvas, 'getContext').mockReturnValue(null)

    startMist(canvas, startMotion(null))()

    expect(canvas).toHaveAttribute('hidden')
    expect(frames).toHaveLength(0)
  })

  /** A canvas whose drawing counts its frames, because jsdom has no WebGL. */
  function mist() {
    const canvas = document.createElement('canvas')
    const drawArrays = vi.fn()
    const gl = new Proxy({ drawArrays } as Record<string, unknown>, { get: (known, name: string) => known[name] ?? (() => ({})) })
    vi.spyOn(canvas, 'getContext').mockReturnValue(gl as never)
    vi.spyOn(canvas, 'clientHeight', 'get').mockReturnValue(300)
    return { canvas, drawArrays }
  }

  it('draws at each frame, and hides the still mist of the styles', () => {
    const { canvas, drawArrays } = mist()
    const stop = startMist(canvas, startMotion(null))

    resize()
    expect(canvas).toHaveAttribute('data-mist-ready')
    frames.shift()!(performance.now())
    expect(drawArrays).toHaveBeenCalledTimes(2)
    stop()
    expect(frames).toHaveLength(0)
  })

  it('draws a single frame when the person asked for less motion', () => {
    reducedMotion = true
    const { canvas, drawArrays } = mist()
    startMist(canvas, startMotion(null))

    resize()
    expect(drawArrays).toHaveBeenCalledTimes(1)
    expect(frames).toHaveLength(0)
  })

  it('gives way to the still mist when the browser takes the drawing away', () => {
    const { canvas } = mist()
    startMist(canvas, startMotion(null))
    resize()

    canvas.dispatchEvent(new Event('webglcontextlost'))

    expect(canvas).not.toHaveAttribute('data-mist-ready')
    expect(canvas).toHaveAttribute('hidden')
    expect(frames).toHaveLength(0)
  })
})

describe('button that pauses the opening', () => {
  const button = () => {
    const element = document.createElement('button')
    element.hidden = true
    return element
  }

  it('stops the drawings and sets them going again', () => {
    const pause = button()
    const motion = startMotion(pause)
    const { container } = render(<ConversationFlow />)
    startConversationFlow(container.querySelector<HTMLElement>('[data-landing-flow]')!, motion)
    expect(pause.hidden).toBe(false)

    pause.click()
    expect(pause).toHaveAttribute('aria-pressed', 'true')
    expect(frames).toHaveLength(0)
    scroll(true)
    expect(frames).toHaveLength(0)

    pause.click()
    expect(pause).toHaveAttribute('aria-pressed', 'false')
    expect(frames).toHaveLength(1)
  })

  it('stays away when nothing moves', () => {
    reducedMotion = true
    const pause = button()
    startMotion(pause)

    expect(pause.hidden).toBe(true)
  })
})
