import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { FinancePanel } from '../../api/types'
import { sumOf } from '../../components/features/accounts/money'
import { currentMonth, shiftMonth } from '../../lib/dates'
import { fakeApi, me, renderAt, signIn } from '../../test/server'

const month = shiftMonth(currentMonth(), -1)

const day = (n: number) => `${month}-${String(n).padStart(2, '0')}`

afterEach(() => vi.unstubAllGlobals())

describe('panel of the accounts', () => {
  const panel: FinancePanel = {
    lastImportAt: `${day(20)}T15:00:00Z`,
    accounts: [
      { account: '', balanceCents: -25000, balanceOn: day(3), reserveFundCents: null, eventsFundCents: null, delinquencyCents: null },
      { account: 'COMERCIAL', balanceCents: null, balanceOn: null, reserveFundCents: null, eventsFundCents: null, delinquencyCents: null },
      { account: 'RESIDENCIAL', balanceCents: 15234018, balanceOn: day(18), reserveFundCents: 8790000, eventsFundCents: 1245000, delinquencyCents: 987654 },
    ],
  }

  it('the old address of the panel opens the cash flow, with every account added up', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Manager'), 'GET /finance/panel': panel,
      'GET /finance/statement': { month, incomeCents: 0, expenseCents: 0, resultCents: 0, expenses: 0, withReceipt: 0, receiptPercent: null, accounts: ['COMERCIAL', 'RESIDENCIAL'], entries: [] },
    })
    renderAt('/accounts/panel')

    const balance = (await screen.findByText('Saldo', { selector: 'dt' })).nextElementSibling
    expect(balance).toHaveTextContent('R$ 152.090')
    expect(balance).toHaveAttribute('title', 'R$ 152.090,18')
    expect(screen.getByRole('tab', { name: 'Visão geral' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText(`Extrato até ${day(18).split('-').reverse().join('/')}`)).toBeInTheDocument()
    expect(screen.getByText('R$ 87.900,00')).toBeInTheDocument()
    expect(screen.getByText('R$ 12.450,00')).toBeInTheDocument()
    expect(screen.getByText('R$ 9.876,54')).toBeInTheDocument()
  })

  it('before any statement it says so, and only the team is sent to import one', async () => {
    signIn()
    const nothing: FinancePanel = { lastImportAt: null, accounts: [{ account: '', balanceCents: null, balanceOn: null, reserveFundCents: null, eventsFundCents: null, delinquencyCents: null }] }
    fakeApi({ 'GET /me': me('Resident'), 'GET /finance/panel': nothing, 'GET /finance/statement': { month, incomeCents: 0, expenseCents: 0, resultCents: 0, expenses: 0, withReceipt: 0, receiptPercent: null, accounts: [], entries: [] } })
    renderAt('/accounts/panel')

    expect(await screen.findByText(/O saldo de cada conta aparece aqui quando a equipe importar um\./)).toBeInTheDocument()
    expect(screen.getByText('Nenhum extrato importado ainda')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Importar extrato' })).not.toBeInTheDocument()
  })

  it('the team is sent to import the first statement', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Staff'), 'GET /finance/panel': { lastImportAt: null, accounts: [] }, 'GET /finance/statement': { month, incomeCents: 0, expenseCents: 0, resultCents: 0, expenses: 0, withReceipt: 0, receiptPercent: null, accounts: [], entries: [] } })
    renderAt('/accounts/panel')

    expect(await screen.findByText(/Importe o arquivo Excel da administradora/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Importar extrato' })).toHaveAttribute('href', '/accounts/import')
    expect(screen.getByRole('tab', { name: 'Importar' })).toHaveAttribute('href', '/accounts/import')
  })

  it('sums a number over the accounts that have it', () => {
    expect(sumOf(panel.accounts, (a) => a.balanceCents)).toBe(15209018)
    expect(sumOf(panel.accounts, (a) => a.reserveFundCents)).toBe(8790000)
    expect(sumOf(panel.accounts, (a) => a.eventsFundCents)).toBe(1245000)
    expect(sumOf([] as FinancePanel['accounts'], (a) => a.balanceCents)).toBeNull()
  })
})
