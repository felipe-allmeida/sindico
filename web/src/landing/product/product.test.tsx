import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { BookingFlow, bookingDelays } from './BookingFlow'
import { CashFlow, CashFlowTable } from './CashFlow'
import { drawnExpenses, drawnMonths, productFeatures } from './features'
import { ProductCards } from './ProductCards'

beforeEach(() => {
  // jsdom has the dialog element but not what opens and closes it, giving the focus back to what had it.
  let opener: Element | null = null
  HTMLDialogElement.prototype.showModal = function () {
    opener = document.activeElement
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
    if (opener instanceof HTMLElement) opener.focus()
    this.dispatchEvent(new Event('close'))
  }
})

const sales = 'https://wa.me/5551000000000'
const openCard = (title: string) => screen.getByRole('button', { name: `Saiba mais: ${title}` })

describe('cards of the product', () => {
  it('shows a card for each feature, with the window closed', () => {
    render(<ProductCards salesUrl={sales} />)

    expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(productFeatures().map(({ title }) => title))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('opens the window of a card, goes on to the next feature and back to the first after the last', async () => {
    const user = userEvent.setup()
    render(<ProductCards salesUrl={sales} />)
    const [first, ...others] = productFeatures()

    await user.click(openCard(first!.title))
    const dialog = screen.getByRole('dialog', { name: first!.title })
    for (const point of first!.points) expect(within(dialog).getByText(point)).toBeInTheDocument()
    expect(within(dialog).getByRole('link', { name: 'Fale com a equipe de vendas' })).toHaveAttribute('href', sales)

    for (const { title, lead } of [...others, first!]) {
      await user.click(within(dialog).getByRole('button', { name: 'Próxima função' }))
      expect(screen.getByRole('dialog', { name: title })).toBe(dialog)
      expect(within(dialog).getByText(lead)).toBeInTheDocument()
    }
  })

  it('opens from any part of the card, and closes by its button or by a click outside', async () => {
    const user = userEvent.setup()
    render(<ProductCards salesUrl={sales} />)
    const { title, text } = productFeatures()[4]!

    await user.click(screen.getByText(text!))
    await user.click(within(screen.getByRole('dialog', { name: title })).getByRole('button', { name: 'Fechar' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(openCard(title)).toHaveFocus()

    await user.click(openCard(title))
    await user.click(screen.getByRole('dialog'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('stays open when a text selected in the window ends outside it', async () => {
    const user = userEvent.setup()
    render(<ProductCards salesUrl={sales} />)
    const { title, lead } = productFeatures()[4]!
    await user.click(openCard(title))
    const dialog = screen.getByRole('dialog', { name: title })

    // The browser sends the click to what holds both ends of the selection, which is the dialog.
    fireEvent.mouseDown(within(dialog).getByText(lead))
    fireEvent.click(dialog)

    expect(dialog).toBeVisible()
    expect(screen.getByRole('dialog', { name: title })).toBe(dialog)
  })

  it('the button of the animation does not open the window of its card', async () => {
    const user = userEvent.setup()
    render(<ProductCards salesUrl={sales} />)

    await user.click(screen.getByRole('button', { name: 'Pausar' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Continuar|Ver a animação/ })).toBeInTheDocument()
  })

  it('leaves out the sales button without an address', async () => {
    const user = userEvent.setup()
    render(<ProductCards salesUrl={null} />)

    await user.click(openCard(productFeatures()[0]!.title))

    expect(screen.queryByRole('link', { name: 'Fale com a equipe de vendas' })).not.toBeInTheDocument()
  })
})

describe('booking from WhatsApp to the site and back', () => {
  const current = () => screen.getAllByRole('listitem').find((item) => item.getAttribute('aria-current') === 'step')?.textContent
  const confirmation = 'A sua reserva do salão de festas para 19/12/2026 foi confirmada.'

  it('goes from the request to the confirmation, and plays again', () => {
    vi.useFakeTimers()
    render(<BookingFlow />)
    expect(current()).toBe('O morador pede')

    const wait = (count: number, from = 0) => { for (const delay of bookingDelays.slice(from, count)) act(() => { vi.advanceTimersByTime(delay) }) }
    wait(3)
    expect(current()).toBe('A equipe confirma')
    expect(screen.queryByText('Confirmada')).not.toBeInTheDocument()
    wait(5, 3)
    expect(current()).toBe('O aviso chega')
    expect(screen.getByText('Confirmada')).toBeVisible()
    expect(screen.getByText(confirmation)).not.toBeVisible()
    wait(7, 5)
    expect(screen.getByText(confirmation)).toBeVisible()

    fireEvent.click(screen.getByRole('button', { name: 'Ver de novo' }))
    expect(current()).toBe('O morador pede')
    expect(screen.getByRole('button', { name: 'Pausar' })).toBeInTheDocument()
  })

  it('stops where it is and goes on from there', () => {
    vi.useFakeTimers()
    render(<BookingFlow />)
    act(() => { vi.advanceTimersByTime(bookingDelays[0]) })

    fireEvent.click(screen.getByRole('button', { name: 'Pausar' }))
    act(() => { vi.advanceTimersByTime(60_000) })
    expect(current()).toBe('O morador pede')

    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(screen.getByRole('button', { name: 'Pausar' })).toBeInTheDocument()
  })

  it('shows the end at once when the person asked for less motion', async () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList)
    render(<BookingFlow />)

    await waitFor(() => expect(screen.getByText(confirmation)).toBeVisible())
    expect(screen.getByRole('button', { name: 'Ver de novo' })).toBeInTheDocument()
  })

  it('waits until it comes into view to play', () => {
    let seen: IntersectionObserverCallback = () => {}
    vi.stubGlobal('IntersectionObserver', class { constructor(callback: IntersectionObserverCallback) { seen = callback } observe() {} disconnect() {} })
    render(<BookingFlow />)
    const comes = (intersectionRatio: number) => act(() => seen([{ intersectionRatio } as IntersectionObserverEntry], {} as IntersectionObserver))

    comes(0.1)
    expect(screen.getByRole('button', { name: 'Ver a animação' })).toBeInTheDocument()
    comes(0.5)
    expect(screen.getByRole('button', { name: 'Pausar' })).toBeInTheDocument()
  })
})

describe('drawn accounts', () => {
  it('shows the last month, and the one pointed at', () => {
    render(<CashFlow />)
    const chart = screen.getByRole('img', { name: /Entradas e saídas por mês\. junho de 2026: entraram R\$\s51\.200, saíram R\$\s46\.900/ })

    expect(screen.getByText('novembro de 2026')).toBeInTheDocument()
    fireEvent.pointerEnter(chart.querySelector('[data-month="2026-08"]')!)
    expect(screen.getByText('agosto de 2026')).toBeInTheDocument()
    expect(screen.getByText(/entraram R\$\s51\.600, saíram R\$\s61\.400/)).toBeInTheDocument()
  })

  it('has the same amounts in a table, with the result of each month', () => {
    render(<CashFlowTable />)

    const august = screen.getByRole('row', { name: /agosto de 2026/, hidden: true })
    expect(august).toHaveTextContent(/R\$\s51\.600.*R\$\s61\.400.*-\s?R\$\s9\.800/)
  })

  it('the largest expenses add up to the expenses of the last month', () => {
    expect(drawnExpenses().reduce((sum, { cents }) => sum + cents, 0)).toBe(drawnMonths.at(-1)!.expenseCents)
  })
})
