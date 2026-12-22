import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Entry, Finding, MonthSummary } from '../../api/types'
import { currentMonth, monthName, shiftMonth } from '../../lib/dates'
import { fakeApi, me, renderAt, signIn } from '../../test/server'
import { against, findingText } from './MonthSummaryPage'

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
    expect(screen.getByRole('link', { name: 'Importar extrato' })).toHaveAttribute('href', '/accounts/import')
    expect(screen.getByRole('tab', { name: 'Importar' })).toHaveAttribute('href', '/accounts/import')
    expect(screen.getByRole('button', { name: 'Mês seguinte' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Geral' }))
    expect(await screen.findByText(/Nada foge do normal neste mês/)).toBeInTheDocument()
    expect(screen.getByText('Nenhuma despesa neste mês.')).toBeInTheDocument()
    expect(screen.getByText('As despesas ficaram iguais em todas as categorias.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Mês anterior' }))
    expect(await screen.findByText('Tudo conferido')).toBeInTheDocument()
    expect(calls.some((c) => c.path === `/finance/summary?month=${month}&account=`)).toBe(true)
  })

  it('a link with an account opens the summary of that account, and keeps it when the month changes', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Manager'),
      [`GET /finance/summary?month=${month}&account=COMERCIAL`]: summary(),
      [`GET /finance/summary?month=${before}&account=COMERCIAL`]: summary({ month: before }),
      [`GET /finance/summary?month=${month}&account=`]: summary(),
    })
    const user = userEvent.setup()
    const { unmount } = renderAt(`/accounts/summary?month=${month}&account=COMERCIAL`)

    expect(await screen.findByRole('button', { name: 'Comercial' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('button', { name: 'Mês anterior' }))
    await waitFor(() => expect(calls.at(-1)!.path).toBe(`/finance/summary?month=${before}&account=COMERCIAL`))
    unmount()

    renderAt(`/accounts/summary?month=${month}&account=general`)
    expect(await screen.findByRole('button', { name: 'Geral' })).toHaveAttribute('aria-pressed', 'true')
    expect(calls.at(-1)!.path).toBe(`/finance/summary?month=${month}&account=`)
  })

  it('an account the building does not have, as from an old link, is let go and the summary shows every account', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Manager'),
      [`GET /finance/summary?month=${month}&account=SALA`]: summary({ entries: 0 }),
      [`GET /finance/summary?month=${month}`]: summary(),
    })
    renderAt(`/accounts/summary?month=${month}&account=SALA`)

    await waitFor(() => expect(screen.getByRole('button', { name: 'Todas as contas' })).toHaveAttribute('aria-pressed', 'true'))
    await waitFor(() => expect(calls.at(-1)!.path).toBe(`/finance/summary?month=${month}`))
    expect((await screen.findAllByText('Energia elétrica')).length).toBeGreaterThan(0)
  })

  it('compares a number with the month before in words', () => {
    expect(against(100, 100, 'outubro')).toBe('Igual a outubro')
    expect(against(150, 100, 'outubro')).toBe('R$ 0,50 a mais que em outubro')
    expect(against(100, 150, 'outubro')).toBe('R$ 0,50 a menos que em outubro')
    expect(findingText(finding({ kind: 'OutOfCompetence', competenceMonth: null }), '2026-11').reason).toContain('foi lançada em novembro de 2026')
    expect(findingText(finding({ kind: 'AboveAverage', referenceCents: null }), '2026-11').reason).toContain('média de R$ 0,00')
  })
})
