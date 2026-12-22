import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Entry, FinancePanel, Finding, MonthSummary, Statement } from '../../api/types'
import { currentMonth, monthName, shiftMonth } from '../../lib/dates'
import { balancesOf, entriesToCheck, toCheckOf } from '../../components/features/accounts/balance'
import { shortCents } from '../../components/features/accounts/money'
import { monthsBetween, presetRange, shortMonth } from '../../components/features/accounts/period'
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
  it('a resident sees the entries and the receipts of the month and no way to change anything', async () => {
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
    renderAt('/accounts?tab=entries')

    expect(await screen.findByText('1 de 2 despesas com comprovante (50%).')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Lançamentos' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.queryByRole('tab', { name: 'Importar' })).not.toBeInTheDocument()
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Visão geral', 'Lançamentos'])
    expect(screen.getByText(/^4 lançamentos em /)).toBeInTheDocument()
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
    renderAt('/accounts?tab=entries')

    expect(await screen.findByText('Nenhum lançamento neste mês.')).toBeInTheDocument()
    expect(screen.getByText('Nenhuma despesa neste mês.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mês seguinte' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Mês anterior' }))

    expect(await screen.findByText('1 de 1 despesa com comprovante (100%).')).toBeInTheDocument()
    expect(screen.getByText('Conserto do portão')).toBeInTheDocument()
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
    renderAt('/accounts?tab=entries')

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
      account: '', date: '2026-12-16', description: 'Conserto do portão',
      category: 'Maintenance', amountCents: 145090, supplier: 'Serralheria Sul', receiptFileId: 'f9',
    })
  })

  it('income has no supplier and no receipt', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Manager'), 'GET /finance/statement': statement([]), 'POST /finance/entries': () => ({ status: 201, body: entry() }) })
    const user = userEvent.setup()
    renderAt('/accounts?tab=entries')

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
    renderAt('/accounts?tab=entries')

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
    renderAt('/accounts?tab=entries')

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
    renderAt('/accounts?tab=entries')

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
    renderAt('/accounts?tab=entries')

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

  it('the resident filters the entries by account, with the receipts of the chosen one', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /finance/statement': statement(entries, { accounts: ['RESIDENCIAL'], incomeCents: 0, expenseCents: 120000, resultCents: -120000, expenses: 2, withReceipt: 0, receiptPercent: 0 }) })
    const user = userEvent.setup()
    renderAt('/accounts?tab=entries')

    expect(await screen.findByText('Portaria')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Contas' })).toHaveTextContent('Todas as contas')
    expect(screen.getByText('Jardim')).toBeInTheDocument()
    expect(screen.getByText('0 de 2 despesas com comprovante (0%).')).toBeInTheDocument()

    await choose(user, 'Contas', 'Residencial')
    expect(screen.queryByText('Portaria')).not.toBeInTheDocument()
    expect(screen.getByText('Jardim')).toBeInTheDocument()
    expect(screen.getByText('0 de 1 despesa com comprovante (0%).')).toBeInTheDocument()

    await choose(user, 'Contas', 'Geral')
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
    renderAt('/accounts?tab=entries')

    await user.click(await screen.findByRole('button', { name: 'Adicionar lançamento' }))
    await choose(user, 'Conta', 'Comercial')
    await user.type(screen.getByLabelText('Descrição'), 'Vitrine')
    await user.type(screen.getByLabelText('Valor (R$)'), '30,00')
    await user.click(screen.getByRole('button', { name: 'Registrar lançamento' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toMatchObject({ account: 'COMERCIAL', description: 'Vitrine', amountCents: 3000 }))
  })

  it('a link with the account and the month opens the entries of that account in that month', async () => {
    signIn()
    const before = shiftMonth(month, -2)
    const calls = fakeApi({ 'GET /me': me('Resident'), 'GET /finance/statement': statement(entries, { month: before, accounts: ['RESIDENCIAL'] }) })
    renderAt(`/accounts?tab=entries&month=${before}&account=RESIDENCIAL`)

    expect(await screen.findByText('Jardim')).toBeInTheDocument()
    expect(screen.queryByText('Portaria')).not.toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Contas' })).toHaveTextContent('Residencial')
    expect(screen.getByText(`1 lançamento em ${monthName(before)}`)).toBeInTheDocument()
    expect(calls.map((c) => c.path)).toContain(`/finance/statement?month=${before}`)
  })

  it('the general account has a name in the link, and an account the month does not have shows them all', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /finance/statement': statement(entries, { accounts: ['RESIDENCIAL'] }) })
    const { unmount } = renderAt('/accounts?tab=entries&account=general')
    expect(await screen.findByText('Portaria')).toBeInTheDocument()
    expect(screen.queryByText('Jardim')).not.toBeInTheDocument()
    unmount()

    renderAt('/accounts?tab=entries&account=COMERCIAL&month=2999-01')
    expect(await screen.findByText('Portaria')).toBeInTheDocument()
    expect(screen.getByText('Jardim')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Contas' })).toHaveTextContent('Todas as contas')
    expect(screen.getByText(`2 lançamentos em ${monthName(month)}`)).toBeInTheDocument()
  })

  it('a building that is a single condo shows no account filter', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /finance/statement': statement([entry()]) })
    renderAt('/accounts?tab=entries')

    expect(await screen.findByText('Conserto do portão')).toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Contas' })).not.toBeInTheDocument()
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

  it('a resident sees what the units paid as one sum, in the account they belong to', async () => {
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
    renderAt('/accounts?tab=entries')

    const units = (await screen.findByText('Pagamentos das unidades')).closest('section')!
    expect(within(units).getByText('3 pagamentos no mês')).toBeInTheDocument()
    expect(within(units).getByText('R$ 1.012,50')).toBeInTheDocument()
    expect(within(units).getByText(/aparece só para quem cuida das contas/)).toBeInTheDocument()
    expect(screen.getByText('Aluguel do salão')).toBeInTheDocument()

    await choose(user, 'Contas', 'Residencial')
    expect(screen.getByText('Pagamentos das unidades')).toBeInTheDocument()

    await choose(user, 'Contas', 'Geral')
    expect(screen.queryByText('Pagamentos das unidades')).not.toBeInTheDocument()
    expect(screen.getByText('Nenhum lançamento neste mês.')).toBeInTheDocument()
  })

  it('with only payments of units in the month the screen shows the sum and not that the month is empty', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /finance/statement': { ...emptyStatement, accounts: [], incomeCents: 50000, resultCents: 50000, unitPayments: [{ account: '', count: 1, cents: 50000 }] } })
    renderAt('/accounts?tab=entries')

    expect(await screen.findByText('1 pagamento no mês')).toBeInTheDocument()
    expect(screen.queryByText('Nenhum lançamento neste mês.')).not.toBeInTheDocument()
  })
})

describe('cash flow', () => {
  const now = currentMonth()
  const panel: FinancePanel = {
    lastImportAt: `${now}-05T12:00:00Z`,
    accounts: [{ account: '', balanceCents: 152340018, balanceOn: `${now}-03`, reserveFundCents: 8790000, eventsFundCents: null, delinquencyCents: 987654 }],
  }
  const month = statement([
    entry(),
    entry({ id: 'e2', description: 'Água', category: 'Utilities', amountCents: 30000, supplier: null, receiptFileId: null }),
  ], { month: now })

  /** The number shown under a name of the figures at the top, and the full amount behind it. */
  const figure = (label: string) => {
    const value = screen.getByText(label, { selector: 'dt' }).nextElementSibling!
    return [value.textContent, value.getAttribute('title')]
  }

  it('shows the balance of the last statement in a few characters, the funds, and opens on the months of the year', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Resident'), 'GET /finance/panel': panel, 'GET /finance/statement': month })
    renderAt('/accounts')

    await screen.findByText('Saldo', { selector: 'dt' })
    expect(figure('Saldo')).toEqual(['R$ 1,52 mi', 'R$ 1.523.400,18'])
    expect(screen.getByText(/^Extrato até \d\d\/\d\d\/\d{4}$/)).toBeInTheDocument()
    expect(screen.getByText('R$ 87.900,00')).toBeInTheDocument()
    expect(screen.getByText('R$ 9.876,54')).toBeInTheDocument()
    expect(screen.queryByText('Fundo de eventos')).not.toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Visão geral' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('combobox', { name: 'Período' })).toHaveTextContent('Este ano')

    const months = Number(now.slice(5))
    const asked = calls.filter((c) => c.path.startsWith('/finance/statement?month=')).map((c) => c.path.slice(-7))
    expect(new Set(asked)).toEqual(new Set(Array.from({ length: months }, (_, i) => shiftMonth(`${now.slice(0, 4)}-01`, i))))
    expect(figure('Entradas')[1]).toBe(new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(12000 * months).replace(/\u00a0/g, ' '))
  })

  it('adds up the period chosen and opens a month to where its money went', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /finance/panel': panel, 'GET /finance/statement': month })
    const user = userEvent.setup()
    renderAt('/accounts')

    await choose(user, 'Período', 'Este mês')
    await waitFor(() => expect(figure('Entradas')).toEqual(['R$ 12.000', 'R$ 12.000,00']))
    expect(figure('Saídas')).toEqual(['R$ 750', 'R$ 750,00'])
    expect(figure('Resultado do período')).toEqual(['R$ 11.250', 'R$ 11.250,00'])

    const name = monthName(now)
    await user.click(screen.getByRole('button', { name: /Ver despesas/ }))
    expect(screen.getByText(`Para onde foi o dinheiro em ${name}`)).toBeInTheDocument()
    expect(screen.getByText('R$ 450,00')).toBeInTheDocument()
    expect(screen.getByText('R$ 300,00')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: `Abrir o resumo de ${name} ›` })).toHaveAttribute('href', `/accounts/summary?month=${now}`)
    await user.click(screen.getByRole('button', { name: /Fechar/ }))
    expect(screen.queryByText(`Para onde foi o dinheiro em ${name}`)).not.toBeInTheDocument()
  })

  it('the person picks the first and the last month by hand', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Resident'), 'GET /finance/panel': panel, 'GET /finance/statement': month })
    const user = userEvent.setup()
    renderAt('/accounts')

    await choose(user, 'Período', 'Escolher os meses')
    await choose(user, 'De', monthName(shiftMonth(now, -14)))
    await choose(user, 'Até', monthName(shiftMonth(now, -13)))

    await waitFor(() => expect(screen.getAllByRole('button', { name: /Ver despesas/ })).toHaveLength(2))
    expect(calls.some((c) => c.path === `/finance/statement?month=${shiftMonth(now, -14)}`)).toBe(true)
    expect(figure('Entradas')[1]).toBe('R$ 24.000,00')
  })

  it('a link with the period, or with the months chosen by hand, opens the same months', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Resident'), 'GET /finance/panel': panel, 'GET /finance/statement': month })
    const { unmount } = renderAt('/accounts?period=three')

    await screen.findByText('Saldo', { selector: 'dt' })
    expect(screen.getByRole('combobox', { name: 'Período' })).toHaveTextContent('3 meses')
    const asked = () => new Set(calls.filter((c) => c.path.startsWith('/finance/statement?month=')).map((c) => c.path.slice(-7)))
    expect(asked()).toEqual(new Set(monthsBetween(...presetRange('three'))))
    unmount()
    calls.length = 0

    renderAt(`/accounts?period=custom&from=${shiftMonth(now, -14)}&to=${shiftMonth(now, -13)}`)
    await waitFor(() => expect(screen.getAllByRole('button', { name: /Ver despesas/ })).toHaveLength(2))
    expect(screen.getByRole('combobox', { name: 'De' })).toHaveTextContent(monthName(shiftMonth(now, -14)))
    expect(asked()).toEqual(new Set([shiftMonth(now, -14), shiftMonth(now, -13)]))
  })

  it('a period the screen does not know, as from an old link, opens the months of the year', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /finance/panel': panel, 'GET /finance/statement': month })
    renderAt('/accounts?period=forever')

    await screen.findByText('Saldo', { selector: 'dt' })
    expect(screen.getByRole('combobox', { name: 'Período' })).toHaveTextContent('Este ano')
  })

  it('looks at one account, with what its units paid inside its income', async () => {
    signIn()
    const rent = entry({ id: 'r1', account: 'RESIDENCIAL', kind: 'Income', category: 'Rentals', description: 'Aluguel do salão', amountCents: 18000, supplier: null })
    fakeApi({
      'GET /me': me('Resident'), 'GET /finance/panel': { lastImportAt: null, accounts: [] },
      'GET /finance/statement': statement([rent, entry()], { month: now, accounts: ['RESIDENCIAL'], incomeCents: 119250, expenseCents: 45000, resultCents: 74250, unitPayments: [{ account: 'RESIDENCIAL', count: 3, cents: 101250 }] }),
    })
    const user = userEvent.setup()
    renderAt('/accounts')

    await choose(user, 'Período', 'Este mês')
    expect(await screen.findByText(/O saldo de cada conta aparece aqui quando a equipe importar um\./)).toBeInTheDocument()
    expect(figure('Saldo')[0]).toBe('—')
    await choose(user, 'Contas', 'Residencial')
    expect(figure('Entradas')[1]).toBe('R$ 1.192,50')
    expect(figure('Saídas')[1]).toBe('R$ 0,00')
    await choose(user, 'Contas', 'Geral')
    expect(figure('Entradas')[1]).toBe('R$ 0,00')
    expect(figure('Saídas')[1]).toBe('R$ 450,00')
    expect(figure('Resultado do período')).toEqual(['-R$ 450', '-R$ 450,00'])
  })

  it('a balance below zero and a million fit the box', () => {
    expect(shortCents(152340018)).toBe('R$ 1,52 mi')
    expect(shortCents(-100000000)).toBe('-R$ 1,00 mi')
    expect(shortCents(99999949)).toBe('R$ 999.999')
    expect(shortCents(-45049)).toBe('-R$ 450')
    expect(shortCents(-40)).toBe('R$ 0')
  })

  it('names the months of each period', () => {
    expect(presetRange('month', '2026-12')).toEqual(['2026-12', '2026-12'])
    expect(presetRange('previous', '2026-01')).toEqual(['2025-12', '2025-12'])
    expect(presetRange('three', '2026-02')).toEqual(['2025-12', '2026-02'])
    expect(presetRange('six', '2026-12')).toEqual(['2026-07', '2026-12'])
    expect(presetRange('year', '2026-04')).toEqual(['2026-01', '2026-04'])
    expect(presetRange('twelve', '2026-12')).toEqual(['2026-01', '2026-12'])
    expect(monthsBetween('2026-03', '2026-01')).toEqual(['2026-01', '2026-02', '2026-03'])
    expect(monthsBetween('2020-01', '2026-12')).toHaveLength(24)
  })
})

describe('accounts on a wide screen', () => {
  const real = window.matchMedia
  afterEach(() => { window.matchMedia = real })

  it('shows the months and the entries in tables', async () => {
    window.matchMedia = (query: string) => ({ ...real(query), matches: query.includes('min-width') })
    signIn()
    fakeApi({
      'GET /me': me('Staff'), 'GET /finance/panel': { lastImportAt: null, accounts: [] },
      'GET /finance/statement': statement([entry(), entry({ id: 'e2', description: 'Água', category: 'Utilities', amountCents: 30000, supplier: null, receiptFileId: null })]),
    })
    const user = userEvent.setup()
    const view = renderAt('/accounts')

    await user.click(within(await screen.findByRole('group', { name: 'Período' })).getByRole('button', { name: 'Este mês' }))
    const months = await screen.findByRole('table', { name: 'Mês a mês' })
    expect(within(months).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Mês', 'Entradas', 'Saídas', 'Resultado', 'Com comprovante'])
    expect(within(months).getByText('1 de 2')).toBeInTheDocument()
    await user.click(within(months).getByRole('button', { name: monthName(month) }))
    expect(screen.getByText(`Para onde foi o dinheiro em ${monthName(month)}`)).toBeInTheDocument()
    view.unmount()

    renderAt('/accounts?tab=entries')
    const table = await screen.findByRole('table', { name: 'Lançamentos' })
    const water = within(table).getByText('Água').closest('tr')!
    expect(within(water).getByText('Sem comprovante')).toBeInTheDocument()
    expect(within(water).getByLabelText('Anexar comprovante')).toBeInTheDocument()
    expect(within(water).getByText('− R$ 300,00')).toBeInTheDocument()
    await user.click(within(water).getByRole('button', { name: 'Cancelar lançamento' }))
    expect(screen.getByLabelText('Por que este lançamento está sendo cancelado')).toBeInTheDocument()
  })
})

describe('what the team still has to check, and the balance month by month', () => {
  const real = window.matchMedia
  afterEach(() => { window.matchMedia = real })
  const now = currentMonth()
  const three = [shiftMonth(now, -2), shiftMonth(now, -1), now]
  const odd = entry({ id: 'e9', description: 'Bomba da piscina', amountCents: 900000 })

  function finding(overrides: Partial<Finding> = {}): Finding {
    return { key: 'k1', kind: 'AboveAverage', account: '', amountCents: 900000, referenceCents: 100000, competenceMonth: null, entries: [odd], verdict: null, note: '', reviewedAt: null, ...overrides }
  }

  function summary(month: string, findings: Finding[] | null): MonthSummary {
    return { month, accounts: [], incomeCents: 0, expenseCents: 0, resultCents: 0, entries: 1, previous: null, topExpenses: [], changes: [], findings }
  }

  const routes = (role: 'Manager' | 'Resident') => ({
    'GET /me': me(role),
    'GET /finance/panel': { lastImportAt: `${now}-05T12:00:00Z`, accounts: [{ account: '', balanceCents: 50000, balanceOn: `${now}-03`, reserveFundCents: null, eventsFundCents: null, delinquencyCents: null }] },
    'GET /finance/statement': statement([], { month: now, incomeCents: 0, expenseCents: 0, resultCents: 0 }),
    'GET /finance/summary': summary(now, []),
    // Every month of the year answers for itself, so the months on the screen never repeat.
    ...Object.fromEntries(monthsBetween(shiftMonth(now, -23), now).map((m) => [`GET /finance/statement?month=${m}`, statement([], { month: m, incomeCents: 0, expenseCents: 0, resultCents: 0 })])),
    ...Object.fromEntries(three.map((m) => [`GET /finance/statement?month=${m}`, statement(m === now ? [entry(), odd] : [], { month: m, incomeCents: 40000, expenseCents: 10000, resultCents: 30000 })])),
    [`GET /finance/summary?month=${now}`]: summary(now, [finding(), finding({ key: 'k2', verdict: 'Cleared' })]),
  })

  it('counts what departs from the usual, marks its month and its entry, and draws the balance at the end of each month', async () => {
    window.matchMedia = (query: string) => ({ ...real(query), matches: query.includes('min-width') })
    signIn()
    fakeApi(routes('Manager'))
    const user = userEvent.setup()
    const view = renderAt('/accounts')

    await user.click(within(await screen.findByRole('group', { name: 'Período' })).getByRole('button', { name: '3 meses' }))
    await waitFor(() => expect(within(screen.getByRole('table', { name: 'Mês a mês' })).getAllByRole('row')).toHaveLength(4))
    const months = screen.getByRole('table', { name: 'Mês a mês' })
    const checks = screen.getByText('A conferir', { selector: 'dt' }).parentElement!
    expect(within(checks).getByText('1')).toBeInTheDocument()
    expect(within(checks).getByRole('link', { name: `Abrir o resumo de ${shortMonth(now)}` })).toHaveAttribute('href', `/accounts/summary?month=${now}`)
    const chart = screen.getByRole('figure', { name: 'Saldo no fim de cada mês' })
    await user.click(within(chart).getByText('Ver os números'))
    expect(within(within(chart).getByRole('table')).getAllByRole('row').slice(1).map((r) => within(r).getAllByRole('cell').map((c) => c.textContent))).toEqual([['-R$ 100'], ['R$ 200'], ['R$ 500']])
    expect(screen.queryByRole('figure', { name: 'Entradas e saídas mês a mês' })).not.toBeInTheDocument()

    expect(within(months).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Mês', 'Entradas', 'Saídas', 'Resultado', 'Com comprovante', 'Saldo final'])
    const row = (m: string) => within(months).getByRole('button', { name: monthName(m) }).closest('tr')!
    expect(within(row(shiftMonth(now, -2))).getByText('-R$ 100,00')).toBeInTheDocument()
    expect(within(row(shiftMonth(now, -1))).getByText('R$ 200,00')).toBeInTheDocument()
    expect(within(row(now)).getByText('R$ 500,00')).toBeInTheDocument()
    expect(within(row(now)).getByText('1 a conferir')).toBeInTheDocument()
    expect(within(row(shiftMonth(now, -1))).queryByText(/a conferir/)).not.toBeInTheDocument()
    view.unmount()

    renderAt('/accounts?tab=entries')
    const table = await screen.findByRole('table', { name: 'Lançamentos' })
    await within(table).findByText('A conferir')
    expect(within(within(table).getByText('Bomba da piscina').closest('tr')!).getByText('A conferir')).toBeInTheDocument()
    expect(within(within(table).getByText('Conserto do portão').closest('tr')!).queryByText('A conferir')).not.toBeInTheDocument()
  })

  it('on a phone the month and the entry carry the same mark, and with nothing to check the box says so', async () => {
    signIn()
    fakeApi({ ...routes('Manager'), [`GET /finance/summary?month=${now}`]: summary(now, [finding({ verdict: 'Problem' })]) })
    const user = userEvent.setup()
    const view = renderAt('/accounts')

    await choose(user, 'Período', '3 meses')
    await screen.findByText('Nada fora do comum')
    expect(screen.getByText('A conferir', { selector: 'dt' }).nextElementSibling).toHaveTextContent('0')
    view.unmount()

    fakeApi(routes('Manager'))
    renderAt('/accounts?tab=entries')
    const odd = (await screen.findByText('Bomba da piscina')).closest('li')!
    expect(await within(odd).findByText('A conferir')).toBeInTheDocument()
    expect(within(screen.getByText('Conserto do portão').closest('li')!).queryByText('A conferir')).not.toBeInTheDocument()
  })

  it('a resident sees no box to check and never asks for what departs from the usual', async () => {
    signIn()
    const calls = fakeApi(routes('Resident'))
    renderAt('/accounts')

    await screen.findByText('Saldo', { selector: 'dt' })
    expect(screen.getByText('Resultado do período', { selector: 'dt' })).toBeInTheDocument()
    expect(screen.queryByText('A conferir', { selector: 'dt' })).not.toBeInTheDocument()
    expect(calls.some((c) => c.path.startsWith('/finance/summary'))).toBe(false)
  })

  it('with the balance outside the months chosen, the chart goes back to the bars, the expenses in a neutral colour and never in yellow', async () => {
    signIn()
    fakeApi(routes('Resident'))
    const user = userEvent.setup()
    renderAt('/accounts')

    await choose(user, 'Período', 'Escolher os meses')
    await choose(user, 'De', monthName(shiftMonth(now, -14)))
    await choose(user, 'Até', monthName(shiftMonth(now, -13)))
    const chart = await screen.findByRole('figure', { name: 'Entradas e saídas mês a mês' })
    expect(screen.queryByRole('figure', { name: 'Saldo no fim de cada mês' })).not.toBeInTheDocument()
    const fills = [...chart.querySelectorAll('rect[fill]')].map((bar) => bar.getAttribute('fill')).filter((fill) => fill?.startsWith('var('))
    expect(new Set(fills)).toEqual(new Set(['var(--mui-palette-primary-main)', 'var(--mui-palette-text-secondary)']))
  })

  it('works out each balance from the one the statement gives', () => {
    const months = ['2026-01', '2026-02', '2026-03', '2026-04']
    expect(balancesOf(months, [10, 20, 30, 40], 100, '2026-02-10')).toEqual([80, 100, 130, 170])
    expect(balancesOf(months, [10, 20, 30, 40], 100, '2026-04-30')).toEqual([10, 30, 60, 100])
    expect(balancesOf(months, [10, 20, 30, 40], 100, '2026-01-31')).toEqual([100, 120, 150, 190])
    expect(balancesOf(months, [10, 20, 30, 40], 100, '2025-12-31')).toBeNull()
    expect(balancesOf(months, [10, 20, 30, 40], null, '2026-02-10')).toBeNull()
    expect(balancesOf(months, [10, 20, 30, 40], 100, null)).toBeNull()
  })

  it('counts only what nobody checked, in the account chosen', () => {
    const summaries = [
      summary('2026-01', [finding(), finding({ key: 'k2', account: 'COMERCIAL' }), finding({ key: 'k3', verdict: 'Cleared' })]),
      summary('2026-02', [finding({ verdict: 'Problem' })]),
      summary('2026-03', null),
      undefined,
    ]
    expect([...toCheckOf(summaries, null)]).toEqual([['2026-01', 2]])
    expect([...toCheckOf(summaries, 'COMERCIAL')]).toEqual([['2026-01', 1]])
    expect([...toCheckOf(summaries, 'RESIDENCIAL')]).toEqual([])
    expect([...entriesToCheck(summaries[0])]).toEqual(['e9'])
    expect([...entriesToCheck(summaries[1])]).toEqual([])
    expect([...entriesToCheck(undefined)]).toEqual([])
  })
})
