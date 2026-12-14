import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Entry, Statement } from '../../api/types'
import { currentMonth, shiftMonth } from '../../lib/dates'
import { choose, fakeApi, me, renderAt, signIn } from '../../test/server'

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
    await choose(user, 'Tipo', 'Taxas de condomínio')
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
    await choose(user, 'Conta', 'Comercial')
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

describe('payments of the units', () => {
  // The statement imported for last month, as in the import of the statement.
  const month = shiftMonth(currentMonth(), -1)

  const day = (n: number) => `${month}-${String(n).padStart(2, '0')}`

  function entry(overrides: Partial<Entry> = {}): Entry {
    return {
      id: 'e1', date: day(6), account: 'RESIDENCIAL', description: 'Energia elétrica', kind: 'Expense', category: 'Utilities', amountCents: 841237,
      supplier: 'CEEE Equatorial', receiptFileId: null, recordedAt: `${day(6)}T12:00:00Z`, voided: false, voidReason: null, competenceMonth: month, imported: true, ...overrides,
    }
  }

  const emptyStatement: Statement = { month: currentMonth(), incomeCents: 0, expenseCents: 0, resultCents: 0, expenses: 0, withReceipt: 0, receiptPercent: null, accounts: ['COMERCIAL', 'RESIDENCIAL'], entries: [] }

  it('a resident sees what the units paid as one sum, inside the income of the chosen account', async () => {
    signIn()
    const rent = entry({ id: 'r1', date: `${currentMonth()}-03`, kind: 'Income', category: 'Rentals', description: 'Aluguel do salão', amountCents: 18000, supplier: null })
    fakeApi({
      'GET /me': me('Resident'),
      'GET /finance/statement': {
        ...emptyStatement, accounts: ['RESIDENCIAL'], incomeCents: 119250, resultCents: 119250, entries: [rent],
        unitPayments: [{ account: 'RESIDENCIAL', count: 3, cents: 101250 }],
      },
    })
    const user = userEvent.setup()
    renderAt('/accounts')

    const units = (await screen.findByText('Pagamentos das unidades')).closest('section')!
    expect(within(units).getByText('3 pagamentos no mês')).toBeInTheDocument()
    expect(within(units).getByText('R$ 1.012,50')).toBeInTheDocument()
    expect(within(units).getByText(/aparece só para quem cuida das contas/)).toBeInTheDocument()
    expect(screen.getByText('Aluguel do salão')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Residencial' }))
    expect(screen.getAllByText('R$ 1.192,50').length).toBeGreaterThan(0)
    expect(screen.getByText('Pagamentos das unidades')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Geral' }))
    expect(screen.queryByText('Pagamentos das unidades')).not.toBeInTheDocument()
    expect(screen.getByText('Nenhum lançamento neste mês.')).toBeInTheDocument()
  })

  it('with only payments of units in the month the screen shows the sum and not that the month is empty', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /finance/statement': { ...emptyStatement, accounts: [], incomeCents: 50000, resultCents: 50000, unitPayments: [{ account: '', count: 1, cents: 50000 }] } })
    renderAt('/accounts')

    expect(await screen.findByText('1 pagamento no mês')).toBeInTheDocument()
    expect(screen.queryByText('Nenhum lançamento neste mês.')).not.toBeInTheDocument()
  })
})
