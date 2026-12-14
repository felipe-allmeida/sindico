import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Procurement, Quote } from '../../api/types'
import { currentMonth } from '../../lib/dates'
import { fakeApi, me, renderAt, signIn } from '../../test/server'

const month = currentMonth()

const day = `${month}-01`

const quote = (id: string, supplier: string, amountCents: number, extra: Partial<Quote> = {}): Quote =>
  ({ id, supplier, amountCents, notes: '', fileId: null, addedAt: `${day}T12:00:00Z`, ...extra })

function procurement(overrides: Partial<Procurement> = {}): Procurement {
  return {
    id: 'p1', title: 'Pintura da fachada', description: 'Duas demãos.', status: 'Collecting', createdAt: `${day}T12:00:00Z`, requiredQuotes: 3,
    chosenQuoteId: null, justification: null, decidedAt: null,
    quotes: [quote('q1', 'Tintas Sul', 1500000, { fileId: 'f2' }), quote('q2', 'Pinta Bem', 1800000, { notes: 'Garantia de 5 anos' }), quote('q3', 'Cores e Cia', 2000000)],
    ...overrides,
  }
}

const pdf = () => new File(['%PDF-1.7'], 'nota.pdf', { type: 'application/pdf' })

afterEach(() => vi.unstubAllGlobals())

describe('hirings', () => {
  it('lists each hiring with its quotes count and the chosen supplier', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Resident'),
      'GET /finance/procurements': [
        procurement(),
        procurement({ id: 'p2', title: 'Troca do interfone', status: 'Decided', chosenQuoteId: 'q1', quotes: [quote('q1', 'Fone Fácil', 320000)] }),
      ],
    })
    renderAt('/procurements')

    const painting = (await screen.findByText('Pintura da fachada')).closest('a')!
    expect(painting).toHaveAttribute('href', '/procurements/p1')
    expect(within(painting).getByText('3 de 3 orçamentos')).toBeInTheDocument()
    expect(within(painting).getByText('Levantando orçamentos')).toBeInTheDocument()
    const intercom = screen.getByText('Troca do interfone').closest('a')!
    expect(within(intercom).getByText('1 de 3 orçamentos')).toBeInTheDocument()
    expect(within(intercom).getByText('Escolhido: Fone Fácil, R$ 3.200,00')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Nova contratação' })).not.toBeInTheDocument()
  })

  it('the team opens a hiring and goes to it', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /finance/procurements': [],
      'POST /finance/procurements': () => ({ status: 201, body: procurement({ id: 'p9', quotes: [] }) }),
      'GET /finance/procurements/p9': procurement({ id: 'p9', quotes: [] }),
    })
    const user = userEvent.setup()
    renderAt('/procurements')

    expect(await screen.findByText('Nenhuma contratação ainda.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Nova contratação' }))
    await user.click(screen.getByRole('button', { name: 'Criar contratação' }))
    expect(await screen.findByText('Informe o título.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('O que está sendo contratado ou comprado'), 'Pintura da fachada')
    await user.click(screen.getByRole('button', { name: 'Criar contratação' }))

    expect(await screen.findByRole('heading', { name: 'Pintura da fachada' })).toBeInTheDocument()
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ title: 'Pintura da fachada', description: '' })
    expect(screen.getByText('Nenhum orçamento ainda.')).toBeInTheDocument()
    expect(screen.getByText('Faltam 3 orçamentos para chegar a três.')).toBeInTheDocument()
  })

  it('a resident reads the quotes and the reason of the choice and cannot change them', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Resident'),
      'GET /finance/procurements/p1': procurement({ status: 'Decided', chosenQuoteId: 'q2', justification: 'Garantia de cinco anos.', decidedAt: new Date().toISOString() }),
    })
    renderAt('/procurements/p1')

    expect(await screen.findByText('Garantia de cinco anos.')).toBeInTheDocument()
    expect(screen.getByText(/^Decidida hoje às /)).toBeInTheDocument()
    const chosen = screen.getByText('Pinta Bem').closest('li')!
    expect(within(chosen).getByText('Escolhido')).toBeInTheDocument()
    expect(within(chosen).getByText('R$ 18.000,00')).toBeInTheDocument()
    expect(within(chosen).getByText('Garantia de 5 anos')).toBeInTheDocument()
    const cheapest = screen.getByText('Tintas Sul').closest('li')!
    expect(within(cheapest).getByText('Menor preço')).toBeInTheDocument()
    expect(within(cheapest).getByRole('button', { name: 'Ver documento do orçamento' })).toBeInTheDocument()
    expect(screen.queryByText('Escolher este orçamento')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Adicionar orçamento' })).not.toBeInTheDocument()
  })

  it('the team adds a quote with its document', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /finance/procurements/p1': procurement({ quotes: [quote('q1', 'Tintas Sul', 1500000)] }),
      'POST /finance/files': () => ({ status: 201, body: { id: 'f9' } }),
      'POST /finance/procurements/p1/quotes': () => ({ status: 201, body: procurement() }),
    })
    const user = userEvent.setup()
    renderAt('/procurements/p1')

    expect(await screen.findByText('Faltam 2 orçamentos para chegar a três.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Adicionar orçamento' }))
    expect(await screen.findByText('Informe o fornecedor.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Fornecedor'), 'Pinta Bem')
    await user.type(screen.getByLabelText('Valor (R$)'), '18.000,00')
    await user.type(screen.getByLabelText('O que está incluído, prazo e garantia (opcional)'), 'Garantia de 5 anos')
    await user.upload(screen.getByLabelText('Documento do orçamento (opcional)'), pdf())
    await user.click(screen.getByRole('button', { name: 'Adicionar orçamento' }))

    await waitFor(() => expect(calls.find((c) => c.path === '/finance/procurements/p1/quotes')?.body)
      .toEqual({ supplier: 'Pinta Bem', amountCents: 1800000, notes: 'Garantia de 5 anos', fileId: 'f9' }))
    await waitFor(() => expect(screen.getByLabelText('Fornecedor')).toHaveValue(''))
  })

  it('choosing the lowest of three needs no reason', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Manager'), 'GET /finance/procurements/p1': procurement(),
      'PUT /finance/procurements/p1/decision': () => ({ body: procurement({ status: 'Decided', chosenQuoteId: 'q1' }) }),
    })
    const user = userEvent.setup()
    renderAt('/procurements/p1')

    await user.click(within((await screen.findByText('Tintas Sul')).closest('li')!).getByRole('button', { name: 'Escolher este orçamento' }))
    expect(screen.getByLabelText('Por que este orçamento (opcional)')).toBeInTheDocument()
    expect(screen.getByText('A decisão não pode ser mudada depois.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Confirmar Tintas Sul' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ quoteId: 'q1', justification: '' }))
  })

  it('choosing a quote that is not the lowest asks for the reason first', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Manager'), 'GET /finance/procurements/p1': procurement(),
      'PUT /finance/procurements/p1/decision': () => ({ body: procurement({ status: 'Decided', chosenQuoteId: 'q2' }) }),
    })
    const user = userEvent.setup()
    renderAt('/procurements/p1')

    await user.click(within((await screen.findByText('Pinta Bem')).closest('li')!).getByRole('button', { name: 'Escolher este orçamento' }))
    await user.click(screen.getByRole('button', { name: 'Confirmar Pinta Bem' }))
    expect(await screen.findByText('Explique a escolha.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'PUT')).toBe(false)

    await user.type(screen.getByLabelText('Por que este orçamento (obrigatório)'), ' Garantia de cinco anos. ')
    await user.click(screen.getByRole('button', { name: 'Confirmar Pinta Bem' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ quoteId: 'q2', justification: 'Garantia de cinco anos.' }))
  })

  it('a hiring of another building shows the server message and a way back', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /finance/procurements/zz': () => ({ status: 404, body: { title: 'Contratação não encontrada.', error_code: 'finance.procurement_not_found' } }) })
    renderAt('/procurements/zz')

    expect(await screen.findByRole('alert')).toHaveTextContent('Contratação não encontrada.')
    expect(screen.getByRole('link', { name: 'Voltar às contratações' })).toHaveAttribute('href', '/procurements')
  })
})
