import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PanelTour, panelTourStep } from './PanelTourSection'

function advanceTime(milliseconds: number): void {
  act(() => vi.advanceTimersByTime(milliseconds))
}

function stubView(): () => void {
  let enterView = (): void => {}
  vi.stubGlobal('IntersectionObserver', class {
    constructor(onIntersection: (entries: { intersectionRatio: number }[]) => void) {
      enterView = () => onIntersection([{ intersectionRatio: 0.5 }])
    }
    observe(): void {}
    disconnect(): void {}
  })
  return () => act(() => enterView())
}

const selected = (): string | null => screen.getByRole('tab', { selected: true }).textContent

describe('panel tour', () => {
  beforeEach(() => vi.useFakeTimers())

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('starts on the requests and waits until it comes into view', () => {
    stubView()
    render(<PanelTour />)

    expect(selected()).toBe('Chamados')
    expect(screen.getByRole('tabpanel')).toHaveTextContent(/Vazamento na garagem, vaga 12.*Vence em 2 horas/)
    advanceTime(panelTourStep * 2)
    expect(selected()).toBe('Chamados')
  })

  it('goes through the conversations and the deadlines, and back to the requests', () => {
    const enterView = stubView()
    render(<PanelTour />)
    enterView()

    advanceTime(panelTourStep - 1)
    expect(selected()).toBe('Chamados')
    advanceTime(1)
    expect(selected()).toBe('Conversas')
    expect(screen.getByRole('tabpanel')).toHaveTextContent(/Posso instalar ar-condicionado na fachada\?.*Para a equipe/)
    advanceTime(panelTourStep)
    expect(selected()).toBe('Prazos')
    expect(screen.getByRole('tabpanel')).toHaveTextContent(/Limpeza das caixas d'água.*Vencida/)
    advanceTime(panelTourStep)
    expect(selected()).toBe('Chamados')
  })

  it('stops on the screen a person picks', () => {
    const enterView = stubView()
    render(<PanelTour />)
    enterView()

    fireEvent.click(screen.getByRole('tab', { name: 'Prazos' }))
    advanceTime(panelTourStep * 3)
    expect(selected()).toBe('Prazos')
  })

  it('never starts when reduced motion is asked for', () => {
    const enterView = stubView()
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('reduce'), media: query,
      addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {},
    }))
    render(<PanelTour />)
    enterView()

    advanceTime(panelTourStep * 2)
    expect(selected()).toBe('Chamados')
  })

  it('starts at once where the browser cannot tell when it comes into view', () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    render(<PanelTour />)

    advanceTime(panelTourStep)
    expect(selected()).toBe('Conversas')
  })
})
