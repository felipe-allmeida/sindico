import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PeriodFilter, usePeriod } from './PeriodFilter'

const options = [
  { value: 'month', label: 'This month', detail: '1 to 23 December' },
  { value: 'thirty', label: '30 days', detail: '24 November to 23 December' },
  { value: 'previous', label: 'Last month' },
] as const

/** A wide screen: every media query of the theme matches. */
function wide() {
  const matchMedia = window.matchMedia
  vi.stubGlobal('matchMedia', (query: string) => ({ ...matchMedia(query), matches: true }))
}

afterEach(() => vi.unstubAllGlobals())

describe('PeriodFilter on a wide screen', () => {
  it('shows the ready periods as buttons, with the one chosen pressed, and tells which was picked', async () => {
    wide()
    const change = vi.fn()
    render(<PeriodFilter options={[...options]} value="month" range={null} onChange={change} onRange={() => {}} />)

    const periods = screen.getByRole('group', { name: 'Período' })
    expect(within(periods).getByRole('button', { name: 'This month' })).toHaveAttribute('aria-pressed', 'true')
    expect(within(periods).getByRole('button', { name: '30 days' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: 'Personalizado' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.queryByText('1 to 23 December')).not.toBeInTheDocument()

    await userEvent.setup().click(within(periods).getByRole('button', { name: '30 days' }))
    expect(change).toHaveBeenCalledExactlyOnceWith('thirty')
  })

  it('sets a period by hand in a box under its button, and uses it only with the two days in order', async () => {
    wide()
    const user = userEvent.setup()
    const range = vi.fn()
    render(<PeriodFilter options={[...options]} value="month" range={null} onChange={() => {}} onRange={range} />)

    const custom = screen.getByRole('button', { name: 'Personalizado' })
    expect(custom).toHaveAttribute('aria-expanded', 'false')
    await user.click(custom)
    expect(custom).toHaveAttribute('aria-expanded', 'true')
    const box = screen.getByRole('dialog', { name: 'Escolha as datas' })
    const apply = within(box).getByRole('button', { name: 'Aplicar' })
    expect(apply).toBeDisabled()

    await user.type(within(box).getByLabelText('De'), '2026-12-10')
    expect(apply).toBeDisabled()
    await user.type(within(box).getByLabelText('Até'), '2026-12-01')
    expect(within(box).getByText('O último dia vem antes do primeiro.')).toBeInTheDocument()
    expect(within(box).getByLabelText('Até')).toBeInvalid()
    expect(apply).toBeDisabled()

    await user.clear(within(box).getByLabelText('Até'))
    await user.type(within(box).getByLabelText('Até'), '2026-12-20')
    expect(within(box).queryByText('O último dia vem antes do primeiro.')).not.toBeInTheDocument()
    await user.click(apply)
    expect(range).toHaveBeenCalledExactlyOnceWith({ from: '2026-12-10', to: '2026-12-20' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('writes the days on the button of the period set by hand, with no ready period pressed', async () => {
    wide()
    render(<PeriodFilter options={[...options]} value="custom" range={{ from: '2026-12-10', to: '2026-12-20' }} onChange={() => {}} onRange={() => {}} />)

    const custom = screen.getByRole('button', { name: '10/12/2026 a 20/12/2026' })
    expect(custom).toHaveAttribute('aria-pressed', 'true')
    for (const button of within(screen.getByRole('group', { name: 'Período' })).getAllByRole('button')) expect(button).toHaveAttribute('aria-pressed', 'false')

    await userEvent.setup().click(custom)
    expect(screen.getByLabelText('De')).toHaveValue('2026-12-10')
    expect(screen.getByLabelText('Até')).toHaveValue('2026-12-20')
  })

  it('closes the box with Esc and changes nothing', async () => {
    wide()
    const user = userEvent.setup()
    const range = vi.fn()
    render(<PeriodFilter options={[...options]} value="month" range={null} onChange={() => {}} onRange={range} />)

    await user.click(screen.getByRole('button', { name: 'Personalizado' }))
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(range).not.toHaveBeenCalled()
  })
})

describe('PeriodFilter on a phone', () => {
  it('is one button that says the period and opens the choices from the bottom, with the days of each', async () => {
    const user = userEvent.setup()
    const change = vi.fn()
    render(<PeriodFilter options={[...options]} value="month" range={null} onChange={change} onRange={() => {}} />)

    const button = screen.getByRole('button', { name: 'Período: This month' })
    expect(button).toHaveTextContent('This month')
    expect(button).toHaveStyle({ minHeight: '44px' })
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('group', { name: 'Período' })).not.toBeInTheDocument()

    await user.click(button)
    const sheet = screen.getByRole('dialog', { name: 'Escolher o período' })
    expect(within(sheet).getByRole('heading', { name: 'Período' })).toBeInTheDocument()
    expect(within(sheet).getByRole('button', { name: 'This month 1 to 23 December' })).toHaveAttribute('aria-pressed', 'true')
    expect(within(sheet).getByRole('button', { name: 'Last month' })).toHaveAttribute('aria-pressed', 'false')
    expect(within(sheet).getByRole('button', { name: 'Personalizado Escolha as datas' })).toHaveAttribute('aria-pressed', 'false')

    await user.click(within(sheet).getByRole('button', { name: '30 days 24 November to 23 December' }))
    expect(change).toHaveBeenCalledExactlyOnceWith('thirty')
    // The sheet leaves with a movement.
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('sets a period by hand inside the same sheet', async () => {
    const user = userEvent.setup()
    const range = vi.fn()
    render(<PeriodFilter options={[...options]} value="month" range={null} onChange={() => {}} onRange={range} />)

    await user.click(screen.getByRole('button', { name: 'Período: This month' }))
    const sheet = screen.getByRole('dialog', { name: 'Escolher o período' })
    expect(within(sheet).queryByLabelText('De')).not.toBeInTheDocument()
    const custom = within(sheet).getByRole('button', { name: 'Personalizado Escolha as datas' })
    await user.click(custom)
    expect(custom).toHaveAttribute('aria-pressed', 'true')
    expect(custom).toHaveAttribute('aria-expanded', 'true')
    expect(within(sheet).getByRole('button', { name: 'This month 1 to 23 December' })).toHaveAttribute('aria-pressed', 'false')

    await user.type(within(sheet).getByLabelText('De'), '2026-11-05')
    await user.type(within(sheet).getByLabelText('Até'), '2026-11-25')
    await user.click(within(sheet).getByRole('button', { name: 'Aplicar' }))
    expect(range).toHaveBeenCalledExactlyOnceWith({ from: '2026-11-05', to: '2026-11-25' })
    // The sheet leaves with a movement.
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('says the days of the period set by hand to a screen reader, and marks it in the sheet', async () => {
    render(<PeriodFilter options={[...options]} value="custom" range={{ from: '2026-11-05', to: '2026-11-25' }} onChange={() => {}} onRange={() => {}} />)

    const button = screen.getByRole('button', { name: 'Período: 05/11/2026 a 25/11/2026' })
    expect(button).toHaveTextContent('Personalizado')
    await userEvent.setup().click(button)
    expect(screen.getByRole('button', { name: 'Personalizado 05/11/2026 a 25/11/2026' })).toHaveAttribute('aria-pressed', 'true')
  })
})

describe('the period in the address', () => {
  const values = ['month', 'thirty', 'previous'] as const

  function Screen() {
    const period = usePeriod(values, 'month')
    const location = useLocation()
    return (
      <>
        <output aria-label="address">{location.pathname + location.search}</output>
        <output aria-label="period">{period.value}{period.range && ` ${period.range.from} ${period.range.to}`}</output>
        <PeriodFilter {...period} options={[...options]} />
      </>
    )
  }
  const at = (address: string) => render(<MemoryRouter initialEntries={[address]}><Screen /></MemoryRouter>)
  const shown = (name: string) => screen.getByRole('status', { name }).textContent

  it('starts at the period the screen opens with and reads the one written in the address', () => {
    at('/accounts')
    expect(shown('period')).toBe('month')

    at('/accounts?period=previous')
    expect(screen.getAllByRole('status', { name: 'period' })[1]).toHaveTextContent('previous')
  })

  it('writes the choice in the address, keeps what else is there and leaves the first period out', async () => {
    wide()
    const user = userEvent.setup()
    at('/accounts?account=A')

    await user.click(screen.getByRole('button', { name: '30 days' }))
    expect(shown('address')).toBe('/accounts?account=A&period=thirty')
    expect(shown('period')).toBe('thirty')

    await user.click(screen.getByRole('button', { name: 'This month' }))
    expect(shown('address')).toBe('/accounts?account=A')
  })

  it('writes the days of a period set by hand, and drops them when a ready period is chosen again', async () => {
    wide()
    const user = userEvent.setup()
    at('/accounts')

    await user.click(screen.getByRole('button', { name: 'Personalizado' }))
    await user.type(screen.getByLabelText('De'), '2026-12-10')
    await user.type(screen.getByLabelText('Até'), '2026-12-20')
    await user.click(screen.getByRole('button', { name: 'Aplicar' }))
    expect(shown('address')).toBe('/accounts?period=custom&from=2026-12-10&to=2026-12-20')
    expect(shown('period')).toBe('custom 2026-12-10 2026-12-20')

    await user.click(screen.getByRole('button', { name: 'Last month' }))
    expect(shown('address')).toBe('/accounts?period=previous')
    expect(shown('period')).toBe('previous')
  })

  it.each([
    ['a period that does not exist', '/accounts?period=decade'],
    ['a period set by hand without its days', '/accounts?period=custom'],
    ['days that are not days', '/accounts?period=custom&from=2026-13-40&to=tomorrow'],
    ['days out of order', '/accounts?period=custom&from=2026-12-20&to=2026-12-10'],
  ])('falls back to the first period for %s', (_case, address) => {
    at(address)
    expect(shown('period')).toBe('month')
  })

  it('ignores days in the address when the period is a ready one', () => {
    at('/accounts?period=thirty&from=2026-12-10&to=2026-12-20')
    expect(shown('period')).toBe('thirty')
  })
})
