import { screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { FinancePanel } from '../../api/types'
import { currentMonth, shiftMonth } from '../../lib/dates'
import { fakeApi, me, renderAt, signIn } from '../../test/server'
import { sumOf } from './FinancePanelPage'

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
    expect(within(general).getByText('-R$ 250,00')).toBeInTheDocument()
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
