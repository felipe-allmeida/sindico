import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Contract, Procurement, Statement, Survey, TicketSummary, Visit, Visits } from '../../api/types'
import { currentMonth, shiftMonth, todayISO } from '../../lib/dates'
import { features } from '../../app/features'
import { contractTerms, fakeApi, me, renderAt, signIn } from '../../test/server'

const today = todayISO()

const month = currentMonth()

function visits(items: Visit[], overrides: Partial<Visits> = {}): Visits {
  return {
    month, kept: 1, missed: 1, keptPercent: 50, required: 1, period: 'Week', monthVisits: 1, items,
    weeks: [
      { start: '2026-12-07', end: '2026-12-13', state: 'Kept', visits: 1 },
      { start: '2026-12-14', end: '2026-12-20', state: 'Missed', visits: 0 },
      { start: '2026-12-21', end: '2026-12-27', state: 'Running', visits: 0 },
      { start: '2026-12-28', end: '2027-01-03', state: 'Upcoming', visits: 0 },
    ],
    ...overrides,
  }
}

function survey(overrides: Partial<Survey> = {}): Survey {
  return { id: 's1', title: 'Pesquisa de dezembro', openedAt: '2026-12-01T12:00:00Z', closedAt: null, answers: 0, myScore: null, myComment: null, result: null, ...overrides }
}

const result = { averageTenths: 40, satisfiedPercent: 66, counts: [0, 0, 1, 1, 1] }

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:photo')
})

describe('service report', () => {
  const contract: Contract = contractTerms()
  const summary: TicketSummary = { month, targetHours: 4, opened: 12, onTime: 9, late: 0, running: 2, overdue: 1, onTimePercent: 90 }
  const statement: Statement = { month, incomeCents: 0, expenseCents: 0, resultCents: 0, expenses: 4, withReceipt: 4, receiptPercent: 100, accounts: [], entries: [] }
  const decided: Procurement = {
    id: 'p1', title: 'Pintura', description: '', status: 'Decided', createdAt: `${today}T12:00:00Z`, requiredQuotes: 3, chosenQuoteId: 'q1',
    justification: 'Urgência.', decidedAt: `${today}T15:00:00Z`, quotes: [{ id: 'q1', supplier: 'A', amountCents: 100, notes: '', fileId: null, addedAt: `${today}T12:00:00Z` }],
  }
  const routes = {
    'GET /me': me('Counselor'), 'GET /service/contract': contract, 'GET /tickets/summary': summary, 'GET /finance/statement': statement,
    'GET /service/visits': visits([], { kept: 3, missed: 0, keptPercent: 100 }), 'GET /finance/procurements': [decided],
    'GET /building/obligations': { open: 5, overdue: 0, dueSoon: 0, items: [] },
    'GET /service/surveys': [survey({ closedAt: '2026-12-15T12:00:00Z', answers: 3, result })],
  }
  const table = () => screen.getAllByRole('row').slice(1).map((r) => Array.from(r.children).map((c) => c.textContent))

  it('puts each promise next to what happened and how it stands', async () => {
    signIn()
    fakeApi(routes)
    renderAt('/report')

    expect(await screen.findByText('3 de 5 compromissos cumpridos no mês.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Relatório do serviço' })).toBeInTheDocument()
    expect(screen.getByText(/^Residencial Jacarandá, /)).toBeInTheDocument()
    expect(table()).toEqual([
      ['Responder todo chamado em até 4 horas úteis', '9 de 10 chamados respondidos no prazo.', 'Não cumprido'],
      ['Visitar o prédio toda semana', '3 de 3 semanas com visita.', 'Cumprido'],
      ['Mostrar o comprovante de toda despesa', '4 de 4 despesas com comprovante.', 'Cumprido'],
      ['Levantar 3 orçamentos em cada contratação', '0 de 1 contratação decidida com orçamentos suficientes.', 'Não cumprido'],
      ['Manter as obrigações do prédio em dia', 'Nada vencido entre 5 obrigações.', 'Cumprido'],
    ])
    expect(screen.getByText('Média 4,0 de 5 em "Pesquisa de dezembro", com 3 respostas.')).toBeInTheDocument()
    expect(screen.getByText(/^Emitido em /)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '‹ Voltar aos compromissos' })).toHaveAttribute('href', '/commitments?tab=contract')
  })

  it('prints when asked and reads the month again when the reader goes back one', async () => {
    signIn()
    const calls = fakeApi(routes)
    const print = vi.spyOn(window, 'print').mockImplementation(() => {})
    const user = userEvent.setup()
    renderAt('/report')

    await user.click(await screen.findByRole('button', { name: 'Imprimir' }))
    expect(print).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Mês seguinte' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Mês anterior' }))
    const previous = shiftMonth(month, -1)
    await waitFor(() => expect(calls.map((c) => c.path)).toEqual(expect.arrayContaining([
      `/tickets/summary?month=${previous}`, `/finance/statement?month=${previous}`, `/service/visits?month=${previous}`,
    ])))
    print.mockRestore()
  })

  it('opens the month named in the address, so a reload or a link sent to someone shows the same report', async () => {
    signIn()
    const previous = shiftMonth(month, -1)
    const calls = fakeApi(routes)
    renderAt(`/report?month=${previous}`)

    await waitFor(() => expect(calls.map((c) => c.path)).toContain(`/tickets/summary?month=${previous}`))
    expect(screen.getByRole('button', { name: 'Mês seguinte' })).toBeEnabled()
    expect(calls.some((c) => c.path === `/tickets/summary?month=${month}`)).toBe(false)
  })

  it('says there was nothing to measure in an empty month', async () => {
    signIn()
    fakeApi({
      ...routes, 'GET /tickets/summary': { ...summary, onTime: 0, overdue: 0, onTimePercent: null },
      'GET /finance/statement': { ...statement, expenses: 0, withReceipt: 0, receiptPercent: null },
      'GET /service/visits': visits([], { kept: 0, missed: 0, keptPercent: null }), 'GET /finance/procurements': [],
      'GET /building/obligations': { open: 0, overdue: 0, dueSoon: 0, items: [] }, 'GET /service/surveys': [],
    })
    renderAt('/report')

    expect(await screen.findByText('Ainda não houve o que medir neste mês.')).toBeInTheDocument()
    expect(table().map((r) => r[2])).toEqual(Array(5).fill('Sem o que medir'))
    expect(screen.getByText('Nenhuma pesquisa encerrada ainda.')).toBeInTheDocument()
  })
})

describe('brand on the service report', () => {
  const routes = {
    'GET /me': me('Resident'), 'GET /service/contract': contractTerms(), 'GET /finance/statement': { month, incomeCents: 0, expenseCents: 0, resultCents: 0, expenses: 0, withReceipt: 0, receiptPercent: null, accounts: [], entries: [] },
    'GET /tickets/summary': { month, targetHours: 4, opened: 0, onTime: 0, late: 0, running: 0, overdue: 0, onTimePercent: null },
    'GET /service/visits': visits([], { kept: 0, missed: 0, keptPercent: null }), 'GET /finance/procurements': [],
    'GET /building/obligations': { open: 0, overdue: 0, dueSoon: 0, items: [] }, 'GET /service/surveys': [],
  }
  const logo = { id: 'l1', fileName: 'logo.png', contentType: 'image/png', size: 2048 }
  const header = () => screen.getByRole('heading', { name: 'Relatório do serviço' }).closest('header') as HTMLElement

  it('shows the logo and the name of who provides the service at the top of the report, above its title', async () => {
    signIn()
    const calls = fakeApi({ ...routes, 'GET /service/brand': { name: 'Gestão Prime Condomínios', logo }, 'GET /service/brand/logo/l1': {} })
    renderAt('/report')

    const brand = await screen.findByRole('group', { name: 'Quem presta o serviço' })
    const image = await within(brand).findByRole('img', { name: 'Logotipo de Gestão Prime Condomínios' })
    expect(image).toHaveAttribute('src', 'blob:photo')
    expect(within(brand).getByText('Gestão Prime Condomínios')).toBeInTheDocument()
    expect(header()).toContainElement(brand)
    expect(brand.compareDocumentPosition(screen.getByRole('heading', { name: 'Relatório do serviço' }))).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    expect(calls.some((c) => c.path === '/service/brand/logo/l1')).toBe(true)
  })

  it('shows only the name when there is no logo, and asks for no image', async () => {
    signIn()
    const calls = fakeApi({ ...routes, 'GET /service/brand': { name: 'Ana Ribeiro, síndica profissional', logo: null } })
    renderAt('/report')

    const brand = await screen.findByRole('group', { name: 'Quem presta o serviço' })
    expect(within(brand).getByText('Ana Ribeiro, síndica profissional')).toBeInTheDocument()
    expect(within(brand).queryByRole('img')).not.toBeInTheDocument()
    expect(calls.some((c) => c.path.startsWith('/service/brand/logo'))).toBe(false)
  })

  it('shows the logo alone when there is no name', async () => {
    signIn()
    fakeApi({ ...routes, 'GET /service/brand': { name: null, logo }, 'GET /service/brand/logo/l1': {} })
    renderAt('/report')

    const brand = await screen.findByRole('group', { name: 'Quem presta o serviço' })
    expect(await within(brand).findByRole('img', { name: 'Logotipo' })).toBeInTheDocument()
  })

  it('stays as before when no brand was registered', async () => {
    signIn()
    fakeApi({ ...routes, 'GET /service/brand': { name: null, logo: null } })
    renderAt('/report')

    expect(await screen.findByText('Ainda não houve o que medir neste mês.')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('group', { name: 'Quem presta o serviço' })).not.toBeInTheDocument())
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(header().firstElementChild).toContainElement(screen.getByRole('heading', { name: 'Relatório do serviço' }))
  })
})

describe('service report with the visits turned off', () => {
  it('opens without the visits and leaves their row out', async () => {
    features.visits = false
    signIn()
    const calls = fakeApi({
      'GET /me': me('Manager'), 'GET /service/contract': contractTerms(), 'GET /service/brand': { name: null, logo: null },
      'GET /tickets/summary': { month, targetHours: 4, opened: 0, onTime: 0, late: 0, running: 0, overdue: 0, onTimePercent: null },
      'GET /finance/statement': { month, incomeCents: 0, expenseCents: 0, resultCents: 0, expenses: 0, withReceipt: 0, receiptPercent: null, accounts: [], entries: [] },
      'GET /finance/procurements': [], 'GET /building/obligations': { open: 0, overdue: 0, dueSoon: 0, items: [] }, 'GET /service/surveys': [],
    })
    renderAt('/report')

    expect(await screen.findByText('Ainda não houve o que medir neste mês.')).toBeInTheDocument()
    expect(screen.queryByText('Visitar o prédio toda semana')).not.toBeInTheDocument()
    expect(screen.getAllByRole('row')).toHaveLength(5)
    expect(calls.some((c) => c.path.startsWith('/service/visits'))).toBe(false)
  })
})
