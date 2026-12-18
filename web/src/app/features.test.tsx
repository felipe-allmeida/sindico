import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Obligations, TicketSummary, Visits } from '../api/types'
import { currentMonth } from '../lib/dates'
import { contractTerms, fakeApi, me, renderAt, signIn } from '../test/server'
import { features, shownContract } from './features'

const month = currentMonth()
const summary: TicketSummary = { month, targetHours: 4, opened: 0, onTime: 0, late: 0, running: 0, overdue: 0, onTimePercent: null }
const visits: Visits = { month, weeks: [], kept: 0, missed: 0, keptPercent: null, required: 1, period: 'Week', monthVisits: 0, items: [] }
const obligations: Obligations = { open: 0, overdue: 0, dueSoon: 0, pending: 0, items: [] }
const routes = (role: 'Resident' | 'Manager') => ({
  'GET /me': me(role), 'GET /my/units': [], 'GET /tickets': [], 'GET /tickets/summary': summary, 'GET /service/visits': visits,
  'GET /building/obligations': obligations, 'GET /building/notices': [], 'GET /service/contract': contractTerms(),
  'GET /units/dashboard': { units: 0, vacant: 0, residents: 0, pendingInvites: 0 },
})
const hidden = ['/finance/statement', '/finance/procurements', '/service/surveys', '/building/documents']
const asked = (calls: { path: string }[]) => calls.map((c) => c.path).filter((p) => hidden.some((h) => p.startsWith(h)))

describe('parts of the site turned off', () => {
  beforeEach(() => {
    features.accounts = false
    features.procurements = false
    features.documents = false
    features.survey = false
  })

  it('leave the menu', async () => {
    signIn()
    fakeApi(routes('Manager'))
    renderAt('/commitments?tab=contract')

    await screen.findByRole('link', { name: 'Compromissos' })
    const menu = screen.getAllByRole('link').map((a) => a.getAttribute('href'))
    expect(menu).toEqual(expect.arrayContaining(['/', '/commitments', '/tickets', '/notices', '/visits', '/units', '/people']))
    for (const gone of ['/accounts', '/procurements', '/documents', '/survey']) expect(menu).not.toContain(gone)
  })

  it.each(['/accounts', '/procurements', '/procurements/p1', '/documents', '/survey'])('show the page not found to who opens %s', async (path) => {
    signIn()
    const calls = fakeApi(routes('Resident'))
    renderAt(path)

    expect(await screen.findByRole('heading', { level: 1, name: 'Página não encontrada' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ir para o painel' })).toHaveAttribute('href', '/')
    expect(asked(calls)).toEqual([])
  })

  it('take their commitments and cards out of the commitments screen, and nothing about them is asked', async () => {
    signIn()
    const calls = fakeApi(routes('Resident'))
    renderAt('/commitments?tab=contract')

    await screen.findByText('Responder todo chamado em até 4 horas úteis')
    const rows = within(await screen.findByRole('list', { name: /^Compromissos de / })).getAllByRole('listitem')
    expect(rows.map((li) => li.querySelector('b')?.textContent)).toEqual(['Resposta aos chamados', 'Visita toda semana', 'Prazos do prédio'])
    for (const promise of ['Visitar o prédio toda semana', 'Manter as obrigações do prédio em dia']) expect(screen.getByText(promise)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Ver contas ›' })).not.toBeInTheDocument()
    expect(asked(calls)).toEqual([])
  })

  it('take their rows out of the report', async () => {
    signIn()
    const calls = fakeApi(routes('Resident'))
    renderAt('/report')

    await screen.findByText('Ainda não houve o que medir neste mês.')
    expect(screen.getAllByRole('row').slice(1).map((r) => r.children[0]?.textContent)).toEqual([
      'Responder todo chamado em até 4 horas úteis', 'Visitar o prédio toda semana', 'Manter as obrigações do prédio em dia',
    ])
    expect(screen.queryByText('Satisfação dos moradores')).not.toBeInTheDocument()
    expect(asked(calls)).toEqual([])
  })

  it('do not show in the editor, and saving keeps what the contract had for them', async () => {
    signIn()
    const calls = fakeApi({ ...routes('Manager'), 'PUT /service/contract': () => ({ body: contractTerms() }) })
    const user = userEvent.setup()
    renderAt('/commitments?tab=contract')

    await user.click(await screen.findByRole('button', { name: 'Alterar o contrato' }))
    expect(screen.queryByRole('checkbox', { name: 'Mostrar o comprovante de toda despesa' })).not.toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: 'Levantar orçamentos em cada contratação' })).not.toBeInTheDocument()
    expect(screen.getAllByRole('checkbox')).toHaveLength(3)
    await user.click(screen.getByRole('button', { name: 'Salvar contrato' }))

    expect((await screen.findByText('Responder todo chamado em até 4 horas úteis'))).toBeInTheDocument()
    expect(calls.find((c) => c.method === 'PUT')?.body).toMatchObject({ receiptsEnabled: true, quotesEnabled: true, requiredQuotes: 3 })
  })

  it('leave the start screen without the accounts card and the survey invitation', async () => {
    signIn()
    const calls = fakeApi(routes('Resident'))
    renderAt('/')

    await screen.findByRole('heading', { level: 1, name: /^Olá, / })
    expect(screen.queryByText('Pesquisa de satisfação aberta')).not.toBeInTheDocument()
    expect(asked(calls)).toEqual([])
  })
})

describe('contract as the site shows it', () => {
  it('drops the commitments of the parts that are off and keeps the rest as stored', () => {
    features.accounts = false
    features.procurements = true
    const stored = contractTerms({ custom: [{ id: 'c1', text: 'Reunião mensal', kept: null }] })

    expect(shownContract(stored)).toEqual({ ...stored, receiptsEnabled: false })

    features.accounts = true
    features.procurements = false
    expect(shownContract(stored)).toEqual({ ...stored, quotesEnabled: false })
    expect(shownContract(contractTerms({ quotesEnabled: false, receiptsEnabled: false }))).toMatchObject({ quotesEnabled: false, receiptsEnabled: false })
  })

  it('hirings, the survey and visits are off for the pilot, and accounts and documents are on', async () => {
    vi.resetModules()
    const fresh = await import('./features')
    expect(fresh.features).toEqual({ accounts: true, procurements: false, documents: true, survey: false, visits: false })
  })
})
