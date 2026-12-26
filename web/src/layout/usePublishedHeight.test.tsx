import { render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { usePublishedHeight } from './usePublishedHeight'

function Bar() {
  return <div ref={usePublishedHeight('--panel-top')} />
}

describe('usePublishedHeight', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('publishes the height of the bar and takes it back when the bar leaves', () => {
    let measure: () => void = () => {}
    vi.stubGlobal('ResizeObserver', class {
      constructor(callback: () => void) { measure = callback }
      observe() {}
      disconnect() {}
    })
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(74)

    const { unmount } = render(<Bar />)
    measure()
    expect(document.documentElement.style.getPropertyValue('--panel-top')).toBe('74px')

    unmount()
    expect(document.documentElement.style.getPropertyValue('--panel-top')).toBe('')
    vi.restoreAllMocks()
  })

  it('does nothing where the browser cannot watch sizes', () => {
    vi.stubGlobal('ResizeObserver', undefined)
    render(<Bar />)
    expect(document.documentElement.style.getPropertyValue('--panel-top')).toBe('')
  })
})
