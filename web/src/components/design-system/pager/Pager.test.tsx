import { act, render, renderHook, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { pageOf, pageSize, Pager, usePage } from './Pager'

/** A wide screen: every media query of the theme matches. */
function wide() {
  const matchMedia = window.matchMedia
  vi.stubGlobal('matchMedia', (query: string) => ({ ...matchMedia(query), matches: true }))
}

afterEach(() => vi.unstubAllGlobals())

describe('Pager on a wide screen', () => {
  it('says which lines are shown out of how many, twenty at a time, and marks the page open', () => {
    wide()
    render(<Pager label="Pages of the people" page={2} total={554} onChange={() => {}} />)

    expect(screen.getByText('21 a 40 de 554')).toBeInTheDocument()
    const pages = screen.getByRole('navigation', { name: 'Pages of the people' })
    expect(within(pages).getByRole('button', { current: 'page' })).toHaveAccessibleName('Página 2, a aberta')
    expect(within(pages).getByRole('button', { name: 'Ir para a página 28' })).toBeInTheDocument()
  })

  it('ends the count at the last line on the last page', () => {
    wide()
    render(<Pager label="Pages" page={28} total={554} onChange={() => {}} />)

    expect(screen.getByText('541 a 554 de 554')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Próxima página' })).toBeDisabled()
  })

  it('goes to a page by its number and by the arrows', async () => {
    wide()
    const user = userEvent.setup()
    const change = vi.fn()
    render(<Pager label="Pages" page={2} total={554} onChange={change} />)

    await user.click(screen.getByRole('button', { name: 'Ir para a página 3' }))
    await user.click(screen.getByRole('button', { name: 'Página anterior' }))
    await user.click(screen.getByRole('button', { name: 'Próxima página' }))
    expect(change.mock.calls).toEqual([[3], [1], [3]])
  })

  it('counts the pages by the size it is given', () => {
    wide()
    render(<Pager label="Pages" page={1} total={25} perPage={10} onChange={() => {}} />)

    expect(screen.getByText('1 a 10 de 25')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ir para a página 3' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ir para a página 4' })).not.toBeInTheDocument()
  })
})

describe('Pager on a phone', () => {
  it('shows the page out of how many between the arrows, each as tall as a finger needs', async () => {
    const user = userEvent.setup()
    const change = vi.fn()
    render(<Pager label="Pages of the people" page={1} total={554} onChange={change} />)

    const pages = screen.getByRole('navigation', { name: 'Pages of the people' })
    expect(within(pages).getByText('1 de 28')).toHaveAttribute('aria-current', 'page')
    expect(within(pages).queryByRole('button', { name: /Ir para a página/ })).not.toBeInTheDocument()
    expect(screen.queryByText('1 a 20 de 554')).not.toBeInTheDocument()

    const previous = within(pages).getByRole('button', { name: 'Página anterior' })
    const next = within(pages).getByRole('button', { name: 'Próxima página' })
    expect(previous).toBeDisabled()
    expect(next).toHaveStyle({ width: '44px', height: '44px' })
    await user.click(next)
    expect(change).toHaveBeenCalledExactlyOnceWith(2)
  })

  it('stops at the last page', async () => {
    const change = vi.fn()
    render(<Pager label="Pages" page={28} total={554} onChange={change} />)

    expect(screen.getByText('28 de 28')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Próxima página' })).toBeDisabled()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Página anterior' }))
    expect(change).toHaveBeenCalledExactlyOnceWith(27)
  })
})

describe('Pager of a short list', () => {
  it('shows nothing when every line fits in one page', () => {
    const { container, rerender } = render(<Pager label="Pages" page={1} total={20} onChange={() => {}} />)
    expect(container).toBeEmptyDOMElement()

    rerender(<Pager label="Pages" page={1} total={0} onChange={() => {}} />)
    expect(container).toBeEmptyDOMElement()

    rerender(<Pager label="Pages" page={1} total={21} onChange={() => {}} />)
    expect(screen.getByText('1 de 2')).toBeInTheDocument()
  })
})

describe('the page of a list', () => {
  it('has twenty lines, and the last page has what is left', () => {
    const lines = Array.from({ length: 45 }, (_, index) => index + 1)

    expect(pageSize).toBe(20)
    expect(pageOf(lines, 1)).toEqual(lines.slice(0, 20))
    expect(pageOf(lines, 2)[0]).toBe(21)
    expect(pageOf(lines, 3)).toEqual([41, 42, 43, 44, 45])
    expect(pageOf(lines, 2, 10)).toEqual(lines.slice(10, 20))
  })

  it('goes back to the first page when the filter or the search changes', () => {
    const { result, rerender } = renderHook(({ filter }) => usePage(filter), { initialProps: { filter: 'all|' } })
    expect(result.current[0]).toBe(1)

    act(() => result.current[1](3))
    expect(result.current[0]).toBe(3)

    rerender({ filter: 'all|' })
    expect(result.current[0]).toBe(3)

    rerender({ filter: 'all|mar' })
    expect(result.current[0]).toBe(1)

    act(() => result.current[1](2))
    rerender({ filter: 'all|' })
    expect(result.current[0]).toBe(1)
  })
})
