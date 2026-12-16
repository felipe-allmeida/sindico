import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ImportLine, Statement, StatementImport } from '../../api/types'
import { currentMonth, monthName, shiftMonth } from '../../lib/dates'
import { choose, fakeApi, me, renderAt, signIn } from '../../test/server'
import { namesAnotherAccount } from './ImportStatementPage'

const month = shiftMonth(currentMonth(), -1)

const before = shiftMonth(month, -1)

const day = (n: number) => `${month}-${String(n).padStart(2, '0')}`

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
    const steps = () => within(screen.getByRole('list', { name: 'Etapas da importação' })).getAllByRole('listitem')
    const step = () => steps().find((item) => item.getAttribute('aria-current') === 'step')?.textContent
    expect(step()).toBe('1Enviar o arquivo')
    await choose(user, 'Conta deste extrato', /^Residencial/)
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
    expect(step()).toBe('2Conferir os lançamentos')
    expect(steps()[0]).toHaveTextContent('Enviar o arquivo (concluída)')

    await user.click(screen.getByRole('button', { name: 'Importar 2 lançamentos' }))

    expect(await screen.findByRole('heading', { name: 'Extrato importado' })).toBeInTheDocument()
    expect(screen.getByText('2 lançamentos importados')).toBeInTheDocument()
    expect(step()).toBeUndefined()
    expect(steps().map((item) => item.textContent)).toEqual(['✓Enviar o arquivo (concluída)', '✓Conferir os lançamentos (concluída)', '✓Gravar (concluída)'])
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
    expect(screen.getByText('-R$ 1,00')).toBeInTheDocument()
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
    await choose(user, 'Conta deste extrato', /^Residencial/)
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
    const calls = fakeApi({ 'GET /me': me('Resident'), 'GET /finance/statement': emptyStatement, 'GET /finance/panel': { lastImportAt: null, accounts: [] } })
    renderAt('/accounts/import')

    expect(await screen.findByRole('tab', { name: 'Visão geral' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.queryByRole('tab', { name: 'Importar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Importar extrato' })).not.toBeInTheDocument()
    expect(calls.some((c) => c.path.startsWith('/finance/imports'))).toBe(false)
  })
})
