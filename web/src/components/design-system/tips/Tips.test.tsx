import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Tips, type Tip } from './Tips'

const tips: Tip[] = [
  { where: 'Avisos', text: 'Um aviso chega no WhatsApp de cada morador.' },
  { where: 'Reservas', text: 'Um sorteio decide quando duas unidades pedem o mesmo dia.' },
  { where: 'Contas', text: 'Importe o extrato da administradora em Contas.' },
  { where: 'Unidades', text: 'Cadastre as unidades enviando uma planilha.' },
]

/** The tip on screen, by its text, which is the part read aloud when it changes. */
const shown = () => screen.getByText(/./, { selector: '[aria-live] *' }).textContent
const region = () => screen.getByText(/./, { selector: '[aria-live] *' }).parentElement!

function reducedMotion() {
  const real = window.matchMedia
  vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({ ...real(query), matches: query.includes('prefers-reduced-motion: reduce') }))
}

describe('Tips', () => {
  afterEach(() => { vi.useRealTimers() })

  it('starts at a tip drawn at random, with the badge, where it applies and the text read aloud', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5)
    render(<Tips tips={tips} />)

    expect(screen.getByText('Dica')).toBeInTheDocument()
    expect(screen.getByText('em Contas')).toBeInTheDocument()
    expect(shown()).toBe('Importe o extrato da administradora em Contas.')
  })

  it('goes to the next tip by itself after nine seconds, and back to the first after the last', () => {
    vi.useFakeTimers()
    vi.spyOn(Math, 'random').mockReturnValue(0.5)
    render(<Tips tips={tips} />)

    act(() => { vi.advanceTimersByTime(8999) })
    expect(shown()).toBe(tips[2]!.text)
    act(() => { vi.advanceTimersByTime(1) })
    expect(shown()).toBe(tips[3]!.text)
    expect(screen.getByText('em Unidades')).toBeInTheDocument()
    act(() => { vi.advanceTimersByTime(9000) })
    expect(shown()).toBe(tips[0]!.text)
  })

  it('waits the interval asked for', () => {
    vi.useFakeTimers()
    vi.spyOn(Math, 'random').mockReturnValue(0)
    render(<Tips tips={tips} interval={3000} />)

    act(() => { vi.advanceTimersByTime(3000) })
    expect(shown()).toBe(tips[1]!.text)
  })

  it('goes to the next tip at once on Next tip, and the wait starts over', () => {
    vi.useFakeTimers()
    vi.spyOn(Math, 'random').mockReturnValue(0)
    render(<Tips tips={tips} />)

    act(() => { vi.advanceTimersByTime(5000) })
    fireEvent.click(screen.getByRole('button', { name: 'Próxima dica' }))
    expect(shown()).toBe(tips[1]!.text)
    act(() => { vi.advanceTimersByTime(5000) })
    expect(shown()).toBe(tips[1]!.text)
    act(() => { vi.advanceTimersByTime(4000) })
    expect(shown()).toBe(tips[2]!.text)
  })

  it('shows the bar of the wait while the tips turn by themselves', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    render(<Tips tips={tips} />)
    expect(screen.getByTestId('tip-progress')).toBeInTheDocument()
  })

  it('stays on a tip when the device asks for less motion, but Next tip still works', () => {
    reducedMotion()
    vi.useFakeTimers()
    vi.spyOn(Math, 'random').mockReturnValue(0)
    render(<Tips tips={tips} />)

    act(() => { vi.advanceTimersByTime(20_000) })
    expect(shown()).toBe(tips[0]!.text)
    expect(screen.queryByTestId('tip-progress')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Pausar dicas' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Próxima dica' }))
    expect(shown()).toBe(tips[1]!.text)
  })

  it('stops on Pause tips for as long as it takes, and on Resume tips waits the whole interval again', () => {
    vi.useFakeTimers()
    vi.spyOn(Math, 'random').mockReturnValue(0)
    render(<Tips tips={tips} />)

    act(() => { vi.advanceTimersByTime(5000) })
    fireEvent.click(screen.getByRole('button', { name: 'Pausar dicas' }))
    act(() => { vi.advanceTimersByTime(20_000) })
    expect(shown()).toBe(tips[0]!.text)
    expect(screen.getByTestId('tip-progress')).toBeEmptyDOMElement()

    fireEvent.click(screen.getByRole('button', { name: 'Continuar dicas' }))
    expect(screen.getByRole('button', { name: 'Pausar dicas' })).toBeInTheDocument()
    expect(screen.getByTestId('tip-progress')).not.toBeEmptyDOMElement()
    act(() => { vi.advanceTimersByTime(8999) })
    expect(shown()).toBe(tips[0]!.text)
    act(() => { vi.advanceTimersByTime(1) })
    expect(shown()).toBe(tips[1]!.text)
  })

  it('holds while the pointer is over the tips, and starts the wait over when it leaves', () => {
    vi.useFakeTimers()
    vi.spyOn(Math, 'random').mockReturnValue(0)
    render(<Tips tips={tips} />)
    const block = region().parentElement!

    act(() => { vi.advanceTimersByTime(5000) })
    fireEvent.mouseEnter(block)
    act(() => { vi.advanceTimersByTime(20_000) })
    expect(shown()).toBe(tips[0]!.text)
    fireEvent.mouseLeave(block)
    act(() => { vi.advanceTimersByTime(8999) })
    expect(shown()).toBe(tips[0]!.text)
    act(() => { vi.advanceTimersByTime(1) })
    expect(shown()).toBe(tips[1]!.text)
  })

  it('holds while the keyboard is on one of its buttons, and goes on when the focus leaves', () => {
    vi.useFakeTimers()
    vi.spyOn(Math, 'random').mockReturnValue(0)
    render(<><Tips tips={tips} /><button type="button">fora</button></>)

    act(() => { screen.getByRole('button', { name: 'Pausar dicas' }).focus() })
    act(() => { screen.getByRole('button', { name: 'Próxima dica' }).focus() })
    act(() => { vi.advanceTimersByTime(20_000) })
    expect(shown()).toBe(tips[0]!.text)
    act(() => { screen.getByRole('button', { name: 'fora' }).focus() })
    act(() => { vi.advanceTimersByTime(9000) })
    expect(shown()).toBe(tips[1]!.text)
  })

  it('keeps holding while the focus moves from one of its buttons to the other', () => {
    vi.useFakeTimers()
    vi.spyOn(Math, 'random').mockReturnValue(0)
    render(<Tips tips={tips} />)
    const pause = screen.getByRole('button', { name: 'Pausar dicas' })

    act(() => { pause.focus() })
    // The focus leaves for the other button: between this and its arrival, the tips must not turn.
    fireEvent.focusOut(pause, { relatedTarget: screen.getByRole('button', { name: 'Próxima dica' }) })
    act(() => { vi.advanceTimersByTime(20_000) })
    expect(shown()).toBe(tips[0]!.text)
  })

  it('turns at once on Resume tips, even with the pointer and the keyboard still on the tips', () => {
    vi.useFakeTimers()
    vi.spyOn(Math, 'random').mockReturnValue(0)
    render(<Tips tips={tips} />)
    const block = region().parentElement!

    fireEvent.click(screen.getByRole('button', { name: 'Pausar dicas' }))
    const resume = screen.getByRole('button', { name: 'Continuar dicas' })
    fireEvent.mouseEnter(block)
    act(() => { resume.focus() })
    fireEvent.click(resume)

    expect(screen.getByTestId('tip-progress')).not.toBeEmptyDOMElement()
    act(() => { vi.advanceTimersByTime(9000) })
    expect(shown()).toBe(tips[1]!.text)

    // Coming back into the tips holds them again.
    fireEvent.mouseLeave(block)
    fireEvent.mouseEnter(block)
    act(() => { vi.advanceTimersByTime(20_000) })
    expect(shown()).toBe(tips[1]!.text)
  })

  it('does not read aloud the tips that change by themselves, only the one the person asked for', () => {
    vi.useFakeTimers()
    vi.spyOn(Math, 'random').mockReturnValue(0)
    render(<Tips tips={tips} />)

    expect(region()).toHaveAttribute('aria-live', 'off')
    act(() => { vi.advanceTimersByTime(9000) })
    expect(region()).toHaveAttribute('aria-live', 'off')
    fireEvent.click(screen.getByRole('button', { name: 'Próxima dica' }))
    expect(region()).toHaveAttribute('aria-live', 'polite')
  })

  it('on a phone (compact) shows one tip for the visit, without the bar and the buttons', () => {
    vi.useFakeTimers()
    vi.spyOn(Math, 'random').mockReturnValue(0)
    render(<Tips tips={tips} compact />)

    expect(shown()).toBe(tips[0]!.text)
    expect(screen.queryByTestId('tip-progress')).not.toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    act(() => { vi.advanceTimersByTime(20_000) })
    expect(shown()).toBe(tips[0]!.text)
  })

  it('with one tip has nothing to go to: no button, no bar, and it stays', () => {
    vi.useFakeTimers()
    render(<Tips tips={[tips[0]!]} />)

    expect(shown()).toBe(tips[0]!.text)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.queryByTestId('tip-progress')).not.toBeInTheDocument()
    act(() => { vi.advanceTimersByTime(20_000) })
    expect(shown()).toBe(tips[0]!.text)
  })

  it('draws nothing without tips', () => {
    const { container } = render(<Tips tips={[]} />)
    expect(container).toBeEmptyDOMElement()
  })
})
