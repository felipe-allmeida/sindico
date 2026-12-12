import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Entry, Procurement, Quote, Statement } from '../../../api/types'
import { currentMonth, shiftMonth } from '../../../lib/dates'
import { fakeApi, me, renderAt, signIn } from '../../../test/server'

const month = currentMonth()
const day = `${month}-01`

function entry(overrides: Partial<Entry> = {}): Entry {
  return {
    id: 'e1', date: day, account: '', description: 'Conserto do portão', kind: 'Expense', category: 'Maintenance', amountCents: 45000,
    supplier: 'Serralheria Sul', receiptFileId: 'f1', recordedAt: `${day}T12:00:00Z`, voided: false, voidReason: null, ...overrides,
  }
}

function statement(entries: Entry[], overrides: Partial<Statement> = {}): Statement {
  return { month, incomeCents: 1200000, expenseCents: 75000, resultCents: 1125000, expenses: 2, withReceipt: 1, receiptPercent: 50, accounts: [], entries, ...overrides }
}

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

describe('accounts', () => {
  it('a resident sees the totals, the receipts and no way to change anything', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Resident'),
      [`GET /finance/statement?month=${month}`]: statement([
        entry(),
        entry({ id: 'e2', description: 'Água', category: 'Utilities', amountCents: 30000, supplier: null, receiptFileId: null }),
        entry({ id: 'e3', description: 'Taxas do mês', kind: 'Income', category: 'Fees', amountCents: 1200000, supplier: null, receiptFileId: null }),
        entry({ id: 'e4', description: 'Luz em dobro', voided: true, voidReason: 'Lançado em dobro' }),
      ]),
    })
    renderAt('/accounts')

    expect(await screen.findByText('R$ 12.000,00')).toBeInTheDocument()
    expect(screen.getByText('R$ 750,00')).toBeInTheDocument()
    expect(screen.getByText('R$ 11.250,00')).toBeInTheDocument()
    expect(screen.getByText('1 de 2 despesas com comprovante (50%).')).toBeInTheDocument()
    expect(screen.getByText('1 sem comprovante.')).toBeInTheDocument()

    const gate = screen.getByText('Conserto do portão').closest('li')!
    expect(within(gate).getByText('− R$ 450,00')).toBeInTheDocument()
    expect(within(gate).getByText('Manutenção')).toBeInTheDocument()
    expect(within(gate).getByText('Serralheria Sul')).toBeInTheDocument()
    expect(within(gate).getByRole('button', { name: 'Ver comprovante' })).toBeInTheDocument()
    expect(within(screen.getByText('Água').closest('li')!).getByText('Sem comprovante')).toBeInTheDocument()
    const fees = screen.getByText('Taxas do mês').closest('li')!
    expect(within(fees).getByText('+ R$ 12.000,00')).toBeInTheDocument()
    expect(within(fees).queryByText('Sem comprovante')).not.toBeInTheDocument()
    const doubled = screen.getByText('Luz em dobro').closest('li')!
    expect(within(doubled).getByText('Cancelado: Lançado em dobro')).toBeInTheDocument()
    expect(within(doubled).queryByRole('button', { name: 'Ver comprovante' })).not.toBeInTheDocument()

    expect(screen.queryByRole('button', { name: 'Adicionar lançamento' })).not.toBeInTheDocument()
    expect(screen.queryByText('Anexar comprovante')).not.toBeInTheDocument()
    expect(screen.queryByText('Cancelar lançamento')).not.toBeInTheDocument()
  })

  it('walks back through the months and never past the current one', async () => {
    signIn()
    const previous = shiftMonth(month, -1)
    fakeApi({
      'GET /me': me('Resident'),
      [`GET /finance/statement?month=${month}`]: statement([], { incomeCents: 0, expenseCents: 0, resultCents: 0, expenses: 0, withReceipt: 0, receiptPercent: null }),
      [`GET /finance/statement?month=${previous}`]: statement([entry({ date: `${previous}-10` })], { month: previous, incomeCents: 0, expenseCents: 45000, resultCents: -45000, expenses: 1, withReceipt: 1, receiptPercent: 100 }),
    })
    const user = userEvent.setup()
    renderAt('/accounts')

    expect(await screen.findByText('Nenhum lançamento neste mês.')).toBeInTheDocument()
    expect(screen.getByText('Nenhuma despesa neste mês.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mês seguinte' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Mês anterior' }))

    expect(await screen.findByText('1 de 1 despesa com comprovante (100%).')).toBeInTheDocument()
    expect(screen.getByText('-R$ 450,00')).toBeInTheDocument()
    expect(screen.queryByText(/sem comprovante\.$/)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mês seguinte' })).toBeEnabled()
  })

  it('the team records an expense, sending the receipt first', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /finance/statement': statement([]),
      'POST /finance/files': () => ({ status: 201, body: { id: 'f9', name: 'nota.pdf', contentType: 'application/pdf', size: 8 } }),
      'POST /finance/entries': () => ({ status: 201, body: entry() }),
    })
    const user = userEvent.setup()
    renderAt('/accounts')

    await user.click(await screen.findByRole('button', { name: 'Adicionar lançamento' }))
    await user.click(screen.getByRole('button', { name: 'Registrar lançamento' }))
    expect(await screen.findByText('Informe a descrição.')).toBeInTheDocument()
    expect(screen.getByText('Informe um valor maior que zero, como 1.234,56.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'POST')).toBe(false)

    await user.type(screen.getByLabelText('Descrição'), 'Conserto do portão')
    await user.type(screen.getByLabelText('Valor (R$)'), '1.450,90')
    await user.type(screen.getByLabelText('Fornecedor (opcional)'), 'Serralheria Sul')
    await user.upload(screen.getByLabelText('Comprovante'), pdf())
    await user.click(screen.getByRole('button', { name: 'Registrar lançamento' }))

    await waitFor(() => expect(screen.queryByRole('button', { name: 'Registrar lançamento' })).not.toBeInTheDocument())
    const posts = calls.filter((c) => c.method === 'POST')
    expect(posts.map((c) => c.path)).toEqual(['/finance/files', '/finance/entries'])
    expect(posts[0]!.body).toEqual({ file: 'nota.pdf' })
    expect(posts[1]!.body).toEqual({
      account: '', date: `${new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())}`, description: 'Conserto do portão',
      category: 'Maintenance', amountCents: 145090, supplier: 'Serralheria Sul', receiptFileId: 'f9',
    })
  })

  it('income has no supplier and no receipt', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Manager'), 'GET /finance/statement': statement([]), 'POST /finance/entries': () => ({ status: 201, body: entry() }) })
    const user = userEvent.setup()
    renderAt('/accounts')

    await user.click(await screen.findByRole('button', { name: 'Adicionar lançamento' }))
    await user.selectOptions(screen.getByLabelText('Tipo'), 'Taxas de condomínio')
    expect(screen.queryByLabelText('Comprovante')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Fornecedor (opcional)')).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('Descrição'), 'Taxas do mês')
    await user.type(screen.getByLabelText('Valor (R$)'), '12000')
    await user.click(screen.getByRole('button', { name: 'Registrar lançamento' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toMatchObject({ category: 'Fees', amountCents: 1200000, supplier: '', receiptFileId: null }))
  })

  it('the team attaches a missing receipt and cancels an entry with a reason', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /finance/statement': statement([entry({ receiptFileId: null })]),
      'POST /finance/files': () => ({ status: 201, body: { id: 'f9' } }),
      'PUT /finance/entries/e1/receipt': () => ({ body: entry({ receiptFileId: 'f9' }) }),
      'PUT /finance/entries/e1/void': () => ({ body: entry({ voided: true, voidReason: 'Em dobro' }) }),
    })
    const user = userEvent.setup()
    renderAt('/accounts')

    await user.upload(await screen.findByLabelText('Anexar comprovante'), pdf())
    await waitFor(() => expect(calls.find((c) => c.path === '/finance/entries/e1/receipt')?.body).toEqual({ fileId: 'f9' }))

    await user.click(screen.getByRole('button', { name: 'Cancelar lançamento' }))
    const reason = screen.getByLabelText('Por que este lançamento está sendo cancelado')
    await user.click(within(reason.closest('form')!).getByRole('button', { name: 'Cancelar lançamento' }))
    expect(await screen.findByText('Informe o motivo.')).toBeInTheDocument()
    await user.type(reason, 'Em dobro')
    await user.click(within(reason.closest('form')!).getByRole('button', { name: 'Cancelar lançamento' }))

    await waitFor(() => expect(calls.find((c) => c.path === '/finance/entries/e1/void')?.body).toEqual({ reason: 'Em dobro' }))
    await waitFor(() => expect(screen.queryByLabelText('Por que este lançamento está sendo cancelado')).not.toBeInTheDocument())
  })

  it('a refused entry keeps the form and shows the server message', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Staff'), 'GET /finance/statement': statement([]),
      'POST /finance/entries': () => ({ status: 400, body: { title: 'A data não pode ser no futuro.', error_code: 'finance.date_in_future' } }),
    })
    const user = userEvent.setup()
    renderAt('/accounts')

    await user.click(await screen.findByRole('button', { name: 'Adicionar lançamento' }))
    await user.type(screen.getByLabelText('Descrição'), 'Luz')
    await user.type(screen.getByLabelText('Valor (R$)'), '10')
    await user.click(screen.getByRole('button', { name: 'Registrar lançamento' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('A data não pode ser no futuro.')
    expect(screen.getByLabelText('Descrição')).toHaveValue('Luz')
  })

  it('opens a receipt in a new tab, fetched with the session', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Resident'), 'GET /finance/statement': statement([entry()]), 'GET /finance/files/f1': { any: 'bytes' } })
    const open = vi.fn()
    vi.stubGlobal('open', open)
    URL.createObjectURL = vi.fn(() => 'blob:receipt')
    URL.revokeObjectURL = vi.fn()
    const user = userEvent.setup()
    renderAt('/accounts')

    await user.click(await screen.findByRole('button', { name: 'Ver comprovante' }))

    await waitFor(() => expect(open).toHaveBeenCalledWith('blob:receipt', '_blank', 'noopener'))
    expect(calls.some((c) => c.path === '/finance/files/f1')).toBe(true)
  })

  it('says when a receipt cannot be opened', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Resident'), 'GET /finance/statement': statement([entry()]),
      'GET /finance/files/f1': () => ({ status: 404, body: { title: 'Arquivo não encontrado.', error_code: 'finance.file_not_found' } }),
    })
    const user = userEvent.setup()
    renderAt('/accounts')

    await user.click(await screen.findByRole('button', { name: 'Ver comprovante' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Arquivo não encontrado.')
  })

  it('the home screen shows the receipts of the month to a resident', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /my/units': [], 'GET /finance/statement': statement([]) })
    renderAt('/')

    expect(await screen.findByText('1 de 2 despesas com comprovante (50%).')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver contas' })).toHaveAttribute('href', '/accounts')
    expect(screen.getByRole('link', { name: 'Contas' })).toHaveAttribute('href', '/accounts')
    expect(screen.getByRole('link', { name: 'Contratações' })).toHaveAttribute('href', '/procurements')
  })
})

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

describe('accounts of a building with parts', () => {
  const entries = [
    entry({ id: 'e1', description: 'Portaria', account: '', amountCents: 100000, receiptFileId: null }),
    entry({ id: 'e2', description: 'Jardim', account: 'RESIDENCIAL', amountCents: 20000, receiptFileId: null }),
  ]

  it('the resident is told what is shown and filters by account, with the totals of the chosen one', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /finance/statement': statement(entries, { accounts: ['RESIDENCIAL'], incomeCents: 0, expenseCents: 120000, resultCents: -120000 }) })
    const user = userEvent.setup()
    renderAt('/accounts')

    expect(await screen.findByText(/Você vê a conta geral e a conta da sua parte do prédio\./)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Todas as contas' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('Portaria')).toBeInTheDocument()
    expect(screen.getByText('Jardim')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Residencial' }))
    expect(screen.queryByText('Portaria')).not.toBeInTheDocument()
    expect(screen.getByText('Jardim')).toBeInTheDocument()
    expect(screen.getAllByText(/200,00/).length).toBeGreaterThan(0)

    await user.click(screen.getByRole('button', { name: 'Geral' }))
    expect(screen.getByText('Portaria')).toBeInTheDocument()
    expect(screen.queryByText('Jardim')).not.toBeInTheDocument()
  })

  it('the team chooses the account of a new entry', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /finance/statement': statement([], { accounts: ['COMERCIAL', 'RESIDENCIAL'] }),
      'POST /finance/entries': () => ({ status: 201, body: entry() }),
    })
    const user = userEvent.setup()
    renderAt('/accounts')

    await user.click(await screen.findByRole('button', { name: 'Adicionar lançamento' }))
    await user.selectOptions(screen.getByLabelText('Conta'), 'Comercial')
    await user.type(screen.getByLabelText('Descrição'), 'Vitrine')
    await user.type(screen.getByLabelText('Valor (R$)'), '30,00')
    await user.click(screen.getByRole('button', { name: 'Registrar lançamento' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toMatchObject({ account: 'COMERCIAL', description: 'Vitrine', amountCents: 3000 }))
  })

  it('a building that is a single condo shows no account filter', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /finance/statement': statement([entry()]) })
    renderAt('/accounts')

    expect(await screen.findByText('Conserto do portão')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Todas as contas' })).not.toBeInTheDocument()
  })
})
