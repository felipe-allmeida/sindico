import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PanelTour, panelTourStep } from './PanelTour'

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

  it('goes through the conversations and the deadlines, one after another', () => {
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
  })

  it('stops on the screen a person picks', () => {
    const enterView = stubView()
    render(<PanelTour />)
    enterView()

    fireEvent.click(screen.getByRole('tab', { name: 'Prazos' }))
    advanceTime(panelTourStep * 3)
    expect(selected()).toBe('Prazos')
  })

  it('goes on to the next building of a portfolio, and back to the first after the last', () => {
    const enterView = stubView()
    render(<PanelTour />)
    enterView()
    const open = (): string | null => within(screen.getByRole('group', { name: 'Prédios da carteira' })).getByRole('button', { pressed: true }).textContent

    expect(open()).toBe('Edifício Jacarandá')
    for (let screens = 0; screens < 3; screens++) advanceTime(panelTourStep)
    expect([open(), selected()]).toEqual(['Edifício Ipê', 'Chamados'])
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Interfone da portaria sem som')
    for (let screens = 0; screens < 6; screens++) advanceTime(panelTourStep)
    expect([open(), selected()]).toEqual(['Edifício Jacarandá', 'Chamados'])
  })

  it('stops on the building a person picks, keeping the screen', () => {
    const enterView = stubView()
    render(<PanelTour />)
    enterView()
    advanceTime(panelTourStep)

    fireEvent.click(screen.getByRole('button', { name: 'Residencial Aroeira' }))
    advanceTime(panelTourStep * 3)
    expect(selected()).toBe('Conversas')
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Qual o horário da piscina?')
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
