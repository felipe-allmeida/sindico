import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Entry, FinancePanel, Finding, ImportLine, MonthSummary, Statement, StatementImport } from '../../../api/types'
import { currentMonth, monthName, shiftMonth } from '../../../lib/dates'
import { fakeApi, me, renderAt, signIn } from '../../../test/server'
import { sumOf } from '../FinancePanelPage'
import { namesAnotherAccount } from '../ImportStatementPage'
import { against, findingText } from '../MonthSummaryPage'

const month = shiftMonth(currentMonth(), -1)
const before = shiftMonth(month, -1)
const day = (n: number) => `${month}-${String(n).padStart(2, '0')}`

function entry(overrides: Partial<Entry> = {}): Entry {
  return {
    id: 'e1', date: day(6), account: 'RESIDENCIAL', description: 'Energia elétrica', kind: 'Expense', category: 'Utilities', amountCents: 841237,
    supplier: 'CEEE Equatorial', receiptFileId: null, recordedAt: `${day(6)}T12:00:00Z`, voided: false, voidReason: null, competenceMonth: month, imported: true, ...overrides,
  }
}

function finding(overrides: Partial<Finding> = {}): Finding {
  return {
    key: 'k-double', kind: 'Duplicate', account: 'RESIDENCIAL', amountCents: 841237, referenceCents: null, competenceMonth: null,
    entries: [entry(), entry({ id: 'e2', date: day(18) })], verdict: null, note: '', reviewedAt: null, ...overrides,
  }
}

function summary(overrides: Partial<MonthSummary> = {}): MonthSummary {
  return {
    month, accounts: ['COMERCIAL', 'RESIDENCIAL'], incomeCents: 9845000, expenseCents: 2692564, resultCents: 7152436, entries: 5,
    previous: { incomeCents: 9800000, expenseCents: 2000000 },
    topExpenses: [entry(), entry({ id: 'e3', description: 'Água e esgoto', amountCents: 612090, supplier: 'Corsan' })],
    changes: [{ category: 'Utilities', cents: 2294564, previousCents: 1500000 }, { category: 'Cleaning', cents: 0, previousCents: 430000 }],
    findings: [
      finding(),
      finding({ key: 'k-part', kind: 'PartsInMaintenance', amountCents: 398000, entries: [entry({ id: 'e4', description: 'Manutenção do elevador e troca de peça', category: 'Maintenance', amountCents: 398000, supplier: 'Elevadores Atlântida' })] }),
      finding({ key: 'k-late', kind: 'OutOfCompetence', amountCents: 612090, competenceMonth: before, entries: [entry({ id: 'e3', description: 'Água e esgoto', amountCents: 612090 })], verdict: 'Cleared', note: 'A conta chegou depois do fechamento.', reviewedAt: `${day(20)}T12:00:00Z` }),
      finding({ key: 'k-high', kind: 'AboveAverage', amountCents: 900000, referenceCents: 500000, entries: [entry({ id: 'e5', description: 'Gás', amountCents: 900000 })], verdict: 'Problem', note: '' }),
    ],
    ...overrides,
  }
}

const emptyStatement: Statement = { month: currentMonth(), incomeCents: 0, expenseCents: 0, resultCents: 0, expenses: 0, withReceipt: 0, receiptPercent: null, accounts: ['COMERCIAL', 'RESIDENCIAL'], entries: [] }

function line(overrides: Partial<ImportLine> = {}): ImportLine {
  return { number: 1, date: day(6), description: 'Energia elétrica', supplier: 'CEEE Equatorial', competenceMonth: month, kind: 'Expense', category: 'Utilities', amountCents: 841237, status: 'New', error: null, ...overrides }
}

function preview(overrides: Partial<StatementImport> = {}): StatementImport {
  return {
    id: null, fileName: 'extrato-novembro.xlsx', account: 'RESIDENCIAL', fileAccount: 'Residencial', firstDate: day(5), lastDate: day(18), new: 2, repeated: 1, invalid: 1,
    incomeCents: 9845000, expenseCents: 841237, closingBalanceCents: 15234018, reserveFundCents: 8790000, eventsFundCents: 1245000, delinquencyCents: null,
    book: 'CurrentAccount', fileLines: 4, openingBalanceCents: null, previousClosingCents: null,
    lines: [
      line({ number: 1, description: 'Cotas condominiais', kind: 'Income', category: 'Fees', amountCents: 9845000, supplier: null }),
      line({ number: 2 }),
      line({ number: 3, date: day(18), status: 'Repeated' }),
      line({ number: 4, description: 'Sem valor', amountCents: 0, status: 'Invalid', error: 'Informe um valor maior que zero.', competenceMonth: null }),
    ],
    ...overrides,
  }
}

const sheet = () => new File(['PK'], 'extrato-novembro.xlsx', { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })

afterEach(() => vi.unstubAllGlobals())

describe('summary of the month', () => {
  it('shows the team the month in a few lines and what departs from the usual, each with its reason and its entries', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Manager'), [`GET /finance/summary?month=${month}`]: summary() })
    renderAt(`/accounts/summary?month=${month}`)

    expect(await screen.findByText('R$ 98.450,00')).toBeInTheDocument()
    expect(screen.getByText(`R$ 450,00 a mais que em ${monthName(before)}`)).toBeInTheDocument()
    expect(screen.getByText(`R$ 6.925,64 a mais que em ${monthName(before)}`)).toBeInTheDocument()
    expect(screen.getByText('R$ 71.524,36')).toBeInTheDocument()

    const double = screen.getByText('Pagamento em dobro').closest('li')!
    expect(within(double).getByText('A conferir')).toBeInTheDocument()
    expect(within(double).getByText('O mesmo pagamento de cerca de R$ 8.412,37 aparece 2 vezes neste mês. Confira se só um deles era devido.')).toBeInTheDocument()
    expect(within(double).getAllByText('Energia elétrica')).toHaveLength(2)
    expect(within(double).getByText('Residencial')).toBeInTheDocument()

    const part = screen.getByText('Peça cobrada dentro de manutenção').closest('li')!
    expect(within(part).getByText(/fala em peça ou material dentro de uma nota de manutenção/)).toBeInTheDocument()
    const late = screen.getByText('Fora do mês de competência').closest('li')!
    expect(within(late).getByText('Conferido, está certo')).toBeInTheDocument()
    expect(within(late).getByText(new RegExp(`Esta despesa é de ${monthName(before)} e foi lançada em ${monthName(month)}\\. Competência é competência`))).toBeInTheDocument()
    expect(within(late).getByText('Nota: A conta chegou depois do fechamento.')).toBeInTheDocument()
    const high = screen.getByText('Muito acima do normal').closest('li')!
    expect(within(high).getByText('Problema')).toBeInTheDocument()
    expect(within(high).getByText('R$ 9.000,00 neste mês, contra uma média de R$ 5.000,00 nos meses anteriores.')).toBeInTheDocument()
    expect(screen.getByText('2 a conferir')).toBeInTheDocument()

    const largest = screen.getByRole('heading', { name: 'Maiores despesas' }).closest('section')!
    expect(within(largest).getByText('− R$ 6.120,90')).toBeInTheDocument()
    const changed = screen.getByRole('heading', { name: `O que mudou contra ${monthName(before)}` }).closest('section')!
    expect(within(changed).getByText('Subiu R$ 7.945,64: de R$ 15.000,00 para R$ 22.945,64')).toBeInTheDocument()
    expect(within(changed).getByText('Caiu R$ 4.300,00: de R$ 4.300,00 para R$ 0,00')).toBeInTheDocument()
  })

  it('the team marks a finding as a problem with a note', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'), [`GET /finance/summary?month=${month}`]: summary({ findings: [finding()] }),
      'PUT /finance/findings/k-double': () => ({ body: { key: 'k-double', verdict: 'Problem', note: 'Pedi o estorno.', reviewedAt: `${day(20)}T12:00:00Z` } }),
    })
    const user = userEvent.setup()
    renderAt(`/accounts/summary?month=${month}`)

    await user.click(await screen.findByRole('button', { name: 'É um problema' }))
    await user.type(screen.getByLabelText('Qual é o problema (opcional)'), 'Pedi o estorno.')
    await user.click(screen.getByRole('button', { name: 'Marcar como problema' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ month, verdict: 'Problem', note: 'Pedi o estorno.' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Marcar como problema' })).not.toBeInTheDocument())
  })

  it('a refused review says why and keeps the note, and giving up closes the form', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Staff'), [`GET /finance/summary?month=${month}`]: summary({ findings: [finding()] }),
      'PUT /finance/findings/k-double': () => ({ status: 404, body: { title: 'Este item não é mais apontado no mês.', error_code: 'finance.finding_not_found' } }),
    })
    const user = userEvent.setup()
    renderAt(`/accounts/summary?month=${month}`)

    await user.click(await screen.findByRole('button', { name: 'Está certo' }))
    await user.type(screen.getByLabelText('Por que está certo (opcional)'), 'Duas unidades consumidoras.')
    await user.click(screen.getByRole('button', { name: 'Marcar como certo' }))

    expect(await screen.findByText('Este item não é mais apontado no mês.')).toBeInTheDocument()
    expect(screen.getByLabelText('Por que está certo (opcional)')).toHaveValue('Duas unidades consumidoras.')
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.getByRole('button', { name: 'É um problema' })).toBeInTheDocument()
  })

  it('a resident sees the numbers of the month and never the findings', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), [`GET /finance/summary?month=${month}`]: summary({ accounts: ['RESIDENCIAL'], findings: null, previous: null, changes: [] }) })
    renderAt(`/accounts/summary?month=${month}`)

    expect(await screen.findByText('R$ 98.450,00')).toBeInTheDocument()
    expect(screen.queryByText('A conferir')).not.toBeInTheDocument()
    expect(screen.queryByText('Pagamento em dobro')).not.toBeInTheDocument()
    expect(screen.getByText('Não há lançamentos do mês anterior para comparar.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Importar extrato' })).not.toBeInTheDocument()
  })

  it('opens in the current month, looks at one account and says when there is nothing', async () => {
    signIn()
    const now = currentMonth()
    const calls = fakeApi({
      'GET /me': me('Manager'),
      [`GET /finance/summary?month=${now}`]: summary({ month: now, entries: 0, findings: [] }),
      [`GET /finance/summary?month=${now}&account=`]: summary({ month: now, findings: [], changes: [], topExpenses: [] }),
      [`GET /finance/summary?month=${month}&account=`]: summary({ findings: [finding({ verdict: 'Cleared' })] }),
    })
    const user = userEvent.setup()
    renderAt('/accounts/summary?month=2026-13')

    expect(await screen.findByText('Nenhum lançamento neste mês.')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Importar extrato' })).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Mês seguinte' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Geral' }))
    expect(await screen.findByText(/Nada foge do normal neste mês/)).toBeInTheDocument()
    expect(screen.getByText('Nenhuma despesa neste mês.')).toBeInTheDocument()
    expect(screen.getByText('As despesas ficaram iguais em todas as categorias.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Mês anterior' }))
    expect(await screen.findByText('Tudo conferido')).toBeInTheDocument()
    expect(calls.some((c) => c.path === `/finance/summary?month=${month}&account=`)).toBe(true)
  })

  it('compares a number with the month before in words', () => {
    expect(against(100, 100, 'outubro')).toBe('Igual a outubro')
    expect(against(150, 100, 'outubro')).toBe('R$ 0,50 a mais que em outubro')
    expect(against(100, 150, 'outubro')).toBe('R$ 0,50 a menos que em outubro')
    expect(findingText(finding({ kind: 'OutOfCompetence', competenceMonth: null }), '2026-11').reason).toContain('foi lançada em novembro de 2026')
    expect(findingText(finding({ kind: 'AboveAverage', referenceCents: null }), '2026-11').reason).toContain('média de R$ 0,00')
  })
})

describe('panel of the accounts', () => {
  const panel: FinancePanel = {
    lastImportAt: `${day(20)}T15:00:00Z`,
    accounts: [
      { account: '', balanceCents: -25000, balanceOn: day(3), reserveFundCents: null, eventsFundCents: null, delinquencyCents: null },
      { account: 'COMERCIAL', balanceCents: null, balanceOn: null, reserveFundCents: null, eventsFundCents: null, delinquencyCents: null },
      { account: 'RESIDENCIAL', balanceCents: 15234018, balanceOn: day(18), reserveFundCents: 8790000, eventsFundCents: 1245000, delinquencyCents: 987654 },
    ],
  }

  it('shows the balance, the funds and the late fees of each account, and says what the statement did not inform', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Manager'), 'GET /finance/panel': panel })
    renderAt('/accounts/panel')

    const home = (await screen.findByRole('heading', { name: 'Residencial' })).closest('section')!
    expect(within(home).getByText('R$ 152.340,18')).toBeInTheDocument()
    expect(within(home).getByText('R$ 87.900,00')).toBeInTheDocument()
    expect(within(home).getByText('R$ 12.450,00')).toBeInTheDocument()
    expect(within(home).getByText('R$ 9.876,54')).toBeInTheDocument()
    expect(within(home).getByText('Como a administradora informou')).toBeInTheDocument()
    expect(within(home).getByText(/^Extrato até 18\//)).toBeInTheDocument()

    const general = screen.getByRole('heading', { name: 'Geral' }).closest('section')!
    expect(within(general).getByText('-R$ 250,00')).toHaveClass('text-danger')
    expect(within(general).getAllByText('Não informado no extrato')).toHaveLength(3)
    expect(within(screen.getByRole('heading', { name: 'Comercial' }).closest('section')!).getByText('Nenhum extrato desta conta foi importado ainda.')).toBeInTheDocument()

    const all = screen.getByRole('heading', { name: 'Todas as contas somadas' }).closest('section')!
    expect(within(all).getByText('R$ 152.090,18')).toBeInTheDocument()
    expect(screen.getByText(/o sistema não movimenta dinheiro e não cobra ninguém\. Último extrato importado em 20\//)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Painel' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Lançamentos' })).not.toHaveAttribute('aria-current')
  })

  it('before any statement it says so, and only the team is sent to import one', async () => {
    signIn()
    const nothing: FinancePanel = { lastImportAt: null, accounts: [{ account: '', balanceCents: null, balanceOn: null, reserveFundCents: null, eventsFundCents: null, delinquencyCents: null }] }
    fakeApi({ 'GET /me': me('Resident'), 'GET /finance/panel': nothing })
    renderAt('/accounts/panel')

    expect(await screen.findByText(/O saldo de cada conta aparece aqui quando a equipe importar um\./)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Importar extrato' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Geral' })).not.toBeInTheDocument()
  })

  it('the team is sent to import the first statement, and one account alone has no sum', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Staff'), 'GET /finance/panel': { lastImportAt: null, accounts: [] } })
    const first = renderAt('/accounts/panel')
    expect(await screen.findByText(/Importe o arquivo Excel da administradora/)).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Importar extrato' })).toHaveLength(2)
    first.unmount()

    fakeApi({ 'GET /me': me('Staff'), 'GET /finance/panel': { ...panel, accounts: [panel.accounts[2]!] } })
    renderAt('/accounts/panel')
    expect(await screen.findByRole('heading', { name: 'Residencial' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Todas as contas somadas' })).not.toBeInTheDocument()
  })

  it('sums a number over the accounts that have it', () => {
    expect(sumOf(panel.accounts, (a) => a.balanceCents)).toBe(15209018)
    expect(sumOf(panel.accounts, (a) => a.reserveFundCents)).toBe(8790000)
    expect(sumOf([], (a) => a.balanceCents)).toBeNull()
  })
})

describe('import of the statement', () => {
  it('the team checks the file first and only then imports it', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Manager'), 'GET /finance/statement': emptyStatement, 'GET /finance/imports': [],
      'POST /finance/imports/preview': () => ({ body: preview() }),
      'POST /finance/imports': () => ({ status: 201, body: preview({ id: 'i1', repeated: 1 }) }),
    })
    const user = userEvent.setup()
    renderAt('/accounts/import')

    expect(await screen.findByText('Nenhum ainda. O primeiro extrato importado aparece aqui, com os dias que ele cobre.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Conferir o arquivo' })).toBeDisabled()
    await user.selectOptions(await screen.findByLabelText('Conta deste extrato'), 'RESIDENCIAL')
    await user.upload(screen.getByLabelText('Arquivo do extrato'), sheet())
    await user.click(screen.getByRole('button', { name: 'Conferir o arquivo' }))

    expect(await screen.findByText('2 lançamentos novos')).toBeInTheDocument()
    expect(screen.getByText('1 já importado, fica de fora')).toBeInTheDocument()
    expect(screen.getByText('1 com problema, fica de fora')).toBeInTheDocument()
    expect(screen.getByText(/^extrato-novembro\.xlsx: de 05\/.* conta Residencial\.$/)).toBeInTheDocument()
    expect(screen.queryByText(/O arquivo diz que é da conta/)).not.toBeInTheDocument()
    expect(screen.getByText('R$ 152.340,18')).toBeInTheDocument()
    expect(screen.getByText('Não informado no extrato')).toBeInTheDocument()
    const lines = screen.getByRole('heading', { name: 'Lançamentos do arquivo' }).closest('section')!
    expect(within(lines).getAllByRole('listitem')).toHaveLength(4)
    expect(within(lines).getByText('Já importado')).toBeInTheDocument()
    expect(within(lines).getByText('Informe um valor maior que zero.')).toBeInTheDocument()
    expect(within(lines).getAllByText(`De ${monthName(month)}`)).toHaveLength(3)
    expect(calls.filter((c) => c.method === 'POST').map((c) => c.path)).toEqual(['/finance/imports/preview'])

    await user.click(screen.getByRole('button', { name: 'Importar 2 lançamentos' }))

    expect(await screen.findByRole('heading', { name: 'Extrato importado' })).toBeInTheDocument()
    expect(screen.getByText('2 lançamentos importados')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: `Ver o resumo de ${monthName(month)}` })).toHaveAttribute('href', `/accounts/summary?month=${month}`)
    expect(screen.queryByRole('heading', { name: 'Lançamentos do arquivo' })).not.toBeInTheDocument()
    expect(calls.filter((c) => c.method === 'POST').map((c) => [c.path, c.body])).toEqual([
      ['/finance/imports/preview', { file: 'extrato-novembro.xlsx' }], ['/finance/imports', { file: 'extrato-novembro.xlsx' }],
    ])

    await user.click(screen.getByRole('button', { name: 'Importar outro arquivo' }))
    expect(screen.getByRole('button', { name: 'Conferir o arquivo' })).toBeDisabled()
  })

  it('warns when the file names another account, refuses to import nothing and shows what was imported before', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Staff'), 'GET /finance/statement': emptyStatement,
      'GET /finance/imports': [{ id: 'i1', account: 'RESIDENCIAL', fileName: 'extrato-outubro.xlsx', firstDate: `${before}-01`, lastDate: `${before}-28`, entries: 1, importedAt: `${day(2)}T12:00:00Z` }],
      'POST /finance/imports/preview': () => ({ body: preview({ account: '', fileAccount: 'Comercial', new: 0, repeated: 4, invalid: 0, closingBalanceCents: -100 }) }),
    })
    const user = userEvent.setup()
    renderAt('/accounts/import')

    const history = (await screen.findByText('extrato-outubro.xlsx')).closest('li')!
    expect(within(history).getByText('1 lançamento')).toBeInTheDocument()
    expect(within(history).getByText('Residencial')).toBeInTheDocument()
    await user.upload(screen.getByLabelText('Arquivo do extrato'), sheet())
    await user.click(screen.getByRole('button', { name: 'Conferir o arquivo' }))

    expect(await screen.findByText('O arquivo diz que é da conta "Comercial". Confira a conta escolhida acima antes de importar.')).toBeInTheDocument()
    expect(screen.getByText('0 lançamentos novos')).toBeInTheDocument()
    expect(screen.getByText('4 já importados, ficam de fora')).toBeInTheDocument()
    expect(screen.getByText('-R$ 1,00')).toHaveClass('text-danger')
    expect(screen.getByRole('button', { name: 'Importar 0 lançamentos' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Escolher outro arquivo' }))
    expect(screen.queryByText(/O arquivo diz que é da conta/)).not.toBeInTheDocument()
  })

  it('of the reserve fund it keeps only the balance, and says whether the file opens where the month before closed', async () => {
    signIn()
    const fund = { book: 'ReserveFund' as const, new: 0, repeated: 0, invalid: 0, fileLines: 40, lines: [], closingBalanceCents: null, reserveFundCents: 1045678, fileAccount: 'EDIFÍCIO EXEMPLO - RESIDENCIAL (JARDIM' }
    const calls = fakeApi({
      'GET /me': me('Manager'), 'GET /finance/statement': emptyStatement,
      'GET /finance/imports': [{ id: 'i0', account: 'RESIDENCIAL', fileName: 'fundo-outubro.xlsx', firstDate: `${before}-01`, lastDate: `${before}-28`, entries: 0, importedAt: `${day(2)}T12:00:00Z` }],
      'POST /finance/imports/preview': () => ({ body: preview({ ...fund, openingBalanceCents: 912345, previousClosingCents: 912345 }) }),
      'POST /finance/imports': () => ({ status: 201, body: preview({ ...fund, id: 'i2', openingBalanceCents: 912345, previousClosingCents: 870000 }) }),
    })
    const user = userEvent.setup()
    renderAt('/accounts/import')

    expect(within((await screen.findByText('fundo-outubro.xlsx')).closest('li')!).getByText('Saldo do fundo')).toBeInTheDocument()
    await user.selectOptions(await screen.findByLabelText('Conta deste extrato'), 'RESIDENCIAL')
    await user.upload(screen.getByLabelText('Arquivo do extrato'), new File(['%PDF'], 'fundo.pdf', { type: 'application/pdf' }))
    await user.click(screen.getByRole('button', { name: 'Conferir o arquivo' }))

    expect(await screen.findByText('Este arquivo é o extrato do fundo de reserva. Só o saldo do fundo é guardado, para o painel; as 40 linhas dele não viram lançamentos.')).toBeInTheDocument()
    expect(screen.getByText('O arquivo começa com R$ 9.123,45, o mesmo saldo com que o mês anterior fechou.')).toBeInTheDocument()
    expect(screen.getByText('Saldo do fundo lido')).toBeInTheDocument()
    expect(screen.getByText('R$ 10.456,78')).toBeInTheDocument()
    expect(screen.queryByText(/O arquivo diz que é da conta/)).not.toBeInTheDocument()
    expect(screen.queryByText('Entradas')).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Lançamentos do arquivo' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Guardar o saldo do fundo' }))

    expect(await screen.findByText('Saldo do fundo guardado')).toBeInTheDocument()
    expect(screen.getByText('O arquivo começa com R$ 9.123,45, mas o mês anterior fechou com R$ 8.700,00 no extrato importado aqui. Confira se aquele mês foi importado depois de fechado.')).toBeInTheDocument()
    expect(calls.filter((c) => c.method === 'POST').map((c) => c.body)).toEqual([{ file: 'fundo.pdf' }, { file: 'fundo.pdf' }])
  })

  it('tells the account written in the file from the one chosen', () => {
    const parts = ['COMERCIAL', 'RESIDENCIAL']
    expect(namesAnotherAccount('EDIFÍCIO EXEMPLO - RESIDENCIAL (JARDIM', 'RESIDENCIAL', parts)).toBe(false)
    expect(namesAnotherAccount('EDIFÍCIO EXEMPLO - RESIDENCIAL (JARDIM', 'COMERCIAL', parts)).toBe(true)
    expect(namesAnotherAccount('EDIFÍCIO EXEMPLO - Residencial (JARDIM', '', parts)).toBe(true)
    expect(namesAnotherAccount('EDIFÍCIO EXEMPLO (JARDIM DAS ACÁCIAS)', '', parts)).toBe(false)
    expect(namesAnotherAccount('Geral', '', [])).toBe(false)
    expect(namesAnotherAccount('Comercial', '', [])).toBe(true)
    expect(namesAnotherAccount(null, 'RESIDENCIAL', parts)).toBe(false)
    expect(namesAnotherAccount('  ', '', parts)).toBe(false)
  })

  it('says why a file was refused, in the preview and in the confirmation', async () => {
    signIn()
    let refuse = true
    fakeApi({
      'GET /me': me('Staff'), 'GET /finance/statement': { ...emptyStatement, accounts: [] }, 'GET /finance/imports': [],
      'POST /finance/imports/preview': () => (refuse
        ? { status: 400, body: { title: 'Não foi possível ler este arquivo como extrato.', error_code: 'finance.statement_unreadable' } }
        : { body: preview({ account: '', fileAccount: null }) }),
      'POST /finance/imports': () => ({ status: 409, body: { title: 'Este arquivo já foi importado: não há nada novo nele.', error_code: 'finance.nothing_to_import' } }),
    })
    const user = userEvent.setup()
    renderAt('/accounts/import')

    await user.upload(await screen.findByLabelText('Arquivo do extrato'), sheet())
    expect(screen.queryByLabelText('Conta deste extrato')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Conferir o arquivo' }))
    expect(await screen.findByText('Não foi possível ler este arquivo como extrato.')).toBeInTheDocument()

    refuse = false
    await user.click(screen.getByRole('button', { name: 'Conferir o arquivo' }))
    await user.click(await screen.findByRole('button', { name: 'Importar 2 lançamentos' }))
    expect(await screen.findByText('Este arquivo já foi importado: não há nada novo nele.')).toBeInTheDocument()
    expect(screen.getByText(/conta Geral\.$/)).toBeInTheDocument()
  })

  it('a resident is sent back to the entries and sees no way to import', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Resident'), 'GET /finance/statement': emptyStatement })
    renderAt('/accounts/import')

    expect(await screen.findByText('Nenhum lançamento neste mês.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Importar extrato' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Resumo do mês' })).toHaveAttribute('href', '/accounts/summary')
    expect(calls.some((c) => c.path.startsWith('/finance/imports'))).toBe(false)
  })
})

describe('payments of the units', () => {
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
