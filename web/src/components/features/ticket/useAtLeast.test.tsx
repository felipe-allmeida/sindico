import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useAtLeast } from './useAtLeast'

function Probe() {
  const [ref, roomy] = useAtLeast(690)
  return <div ref={ref}>{roomy ? 'roomy' : 'narrow'}</div>
}

afterEach(() => vi.unstubAllGlobals())

describe('useAtLeast', () => {
  it('answers no before the element is measured and follows its width from then on', () => {
    let resize: (width: number) => void = () => {}
    const disconnect = vi.fn()
    vi.stubGlobal('ResizeObserver', class {
      constructor(callback: (entries: { contentRect: { width: number } }[]) => void) { resize = (width) => callback([{ contentRect: { width } }]) }
      observe() {}
      disconnect = disconnect
    })
    const view = render(<Probe />)

    expect(screen.getByText('narrow')).toBeInTheDocument()
    act(() => resize(690))
    expect(screen.getByText('roomy')).toBeInTheDocument()
    act(() => resize(689))
    expect(screen.getByText('narrow')).toBeInTheDocument()
    view.unmount()
    expect(disconnect).toHaveBeenCalled()
  })

  it('measures once where the browser cannot tell when the width changes', () => {
    vi.stubGlobal('ResizeObserver', undefined)
    const width = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 800 } as DOMRect)
    render(<Probe />)

    expect(screen.getByText('roomy')).toBeInTheDocument()
    width.mockRestore()
  })
})
