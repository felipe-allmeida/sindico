import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Contract, Obligations, Statement, Survey, TicketSummary, Visit, Visits } from '../../api/types'
import { currentMonth, shiftMonth } from '../../lib/dates'
import { choose, contractTerms, fakeApi, me, renderAt, signIn } from '../../test/server'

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

/** The commitments of the month, as the list of a phone shows them: the name of each and the words of its state. */
async function commitmentRows() {
  const list = await screen.findByRole('list', { name: /^Compromissos de / })
  return within(list).getAllByRole('listitem')
}
const names = (rows: HTMLElement[]) => rows.map((li) => li.querySelector('b')?.textContent)

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:photo')
})

describe('commitments', () => {
  const summary: TicketSummary = { month, targetHours: 4, opened: 12, onTime: 9, late: 0, running: 2, overdue: 1, onTimePercent: 90 }
  const statement: Statement = { month, incomeCents: 0, expenseCents: 0, resultCents: 0, expenses: 4, withReceipt: 3, receiptPercent: 75, accounts: [], entries: [] }
  const obligations: Obligations = { open: 5, overdue: 2, dueSoon: 1, pending: 0, items: [] }

  it('shows each commitment of the contract with how far it went in the month and its state', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Resident'), 'GET /tickets/summary': summary, 'GET /finance/statement': statement, 'GET /finance/procurements': [],
      'GET /service/visits': visits([], { kept: 2, missed: 1, keptPercent: 66 }), 'GET /building/obligations': obligations, 'GET /service/contract': contractTerms(),
      'GET /service/surveys': [survey({ id: 's2', title: 'Pesquisa de janeiro' }), survey({ closedAt: '2026-12-15T12:00:00Z', answers: 3, result })],
    })
    renderAt('/commitments?tab=contract')

    expect(await screen.findByText('9 de 10 chamados respondidos em até 4 horas úteis.')).toBeInTheDocument()
    expect(await screen.findByText('3 de 4 despesas com comprovante (75%).')).toBeInTheDocument()
    expect(await screen.findByText('2 de 3 semanas com visita (66%).')).toBeInTheDocument()
    expect(await screen.findByText('2 obrigações vencidas.')).toBeInTheDocument()
    expect(await screen.findByText('66% satisfeitos em "Pesquisa de dezembro", com 3 respostas.')).toBeInTheDocument()
    expect(await screen.findByText('Nenhuma contratação foi decidida neste mês.')).toBeInTheDocument()
    expect(screen.getByText('1 atrasado sem resposta.')).toBeInTheDocument()

    const rows = await commitmentRows()
    expect(names(rows)).toEqual(['Resposta aos chamados', 'Comprovantes das despesas', 'Visita toda semana', 'Orçamentos em cada contratação', 'Prazos do prédio', 'Satisfação dos moradores'])
    expect(['Atrasado', 'Atenção', 'Atenção', 'Sem o que medir', 'Atrasado', '4,0 de 5'].map((state, i) => within(rows[i]!).getByText(state))).toHaveLength(6)
    expect(screen.getByRole('progressbar', { name: 'Resposta aos chamados: 90%' })).toHaveAttribute('aria-valuenow', '90')
    for (const [name, href] of [['Ver chamados ›', '/tickets'], ['Ver contas ›', `/accounts?tab=entries&month=${month}`], ['Ver visitas ›', `/visits?month=${month}`], ['Ver contratações ›', '/procurements'], ['Ver prazos ›', '/commitments?tab=deadlines'], ['Ver pesquisas ›', '/survey']] as const)
      expect(screen.getByRole('link', { name })).toHaveAttribute('href', href)
    expect(screen.getByRole('tab', { name: 'Contrato (4 pedem atenção)' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tab', { name: 'Prazos (3 pedem atenção)' })).toHaveAttribute('aria-selected', 'false')
  })

  it('says there is nothing to measure where nothing happened yet', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Resident'),
      'GET /tickets/summary': { ...summary, onTime: 0, overdue: 0, onTimePercent: null },
      'GET /finance/statement': { ...statement, expenses: 0, withReceipt: 0, receiptPercent: null },
      'GET /service/visits': visits([], { kept: 0, missed: 0, keptPercent: null }), 'GET /finance/procurements': [],
      'GET /building/obligations': { open: 0, overdue: 0, dueSoon: 0, pending: 0, items: [] }, 'GET /service/surveys': [survey()], 'GET /service/contract': contractTerms(),
    })
    renderAt('/commitments?tab=contract')

    expect(await screen.findByText('Nenhum chamado chegou ao prazo neste mês.')).toBeInTheDocument()
    expect(await screen.findByText('Nenhuma despesa neste mês.')).toBeInTheDocument()
    expect(await screen.findByText('Nenhuma semana foi avaliada ainda.')).toBeInTheDocument()
    expect(await screen.findByText('Nenhuma obrigação cadastrada ainda.')).toBeInTheDocument()
    expect(await screen.findByText('Nenhuma pesquisa encerrada ainda.')).toBeInTheDocument()
    expect(screen.getAllByText('Sem o que medir')).toHaveLength(6)
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  })

  it('asks the monthly numbers again for the month the reader picks', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Resident'), 'GET /tickets/summary': summary, 'GET /finance/statement': statement, 'GET /service/visits': visits([]),
      'GET /building/obligations': obligations, 'GET /service/surveys': [], 'GET /service/contract': contractTerms(), 'GET /finance/procurements': [],
    })
    const user = userEvent.setup()
    renderAt('/commitments?tab=contract')

    await screen.findByText('3 de 4 despesas com comprovante (75%).')
    await user.click(screen.getByRole('button', { name: 'Mês anterior' }))

    const previous = shiftMonth(month, -1)
    await waitFor(() => expect(calls.map((c) => c.path)).toEqual(expect.arrayContaining([
      `/tickets/summary?month=${previous}`, `/finance/statement?month=${previous}`, `/service/visits?month=${previous}`, `/service/contract?month=${previous}`,
    ])))
  })

  it('a link with a month opens the contract of that month, and its links carry the month', async () => {
    signIn()
    const before = shiftMonth(month, -3)
    const calls = fakeApi({
      'GET /me': me('Resident'), 'GET /tickets/summary': summary, 'GET /finance/statement': statement, 'GET /service/visits': visits([]),
      'GET /building/obligations': obligations, 'GET /service/surveys': [], 'GET /service/contract': contractTerms(), 'GET /finance/procurements': [],
    })
    const user = userEvent.setup()
    renderAt(`/commitments?tab=contract&month=${before}`)

    expect(await screen.findByRole('list', { name: new RegExp(`^Compromissos de `) })).toBeInTheDocument()
    expect(calls.map((c) => c.path)).toEqual(expect.arrayContaining([`/service/contract?month=${before}`, `/service/visits?month=${before}`]))
    expect(await screen.findByRole('link', { name: 'Ver visitas ›' })).toHaveAttribute('href', `/visits?month=${before}`)
    expect(screen.getByRole('link', { name: 'Ver contas ›' })).toHaveAttribute('href', `/accounts?tab=entries&month=${before}`)

    // Going to the deadlines leaves the month of the contract behind.
    await user.click(screen.getByRole('tab', { name: /^Prazos/ }))
    await user.click(screen.getByRole('tab', { name: /^Contrato/ }))
    await waitFor(() => expect(calls.map((c) => c.path)).toContain(`/service/contract?month=${month}`))
  })
})

describe('tabs of commitments', () => {
  const nothing: Obligations = { open: 0, overdue: 0, dueSoon: 0, pending: 0, items: [] }
  const real = window.matchMedia
  afterEach(() => { window.matchMedia = real })

  it('numbers each tab in red when something is late and in yellow when it is only near', async () => {
    const tone = (name: string) => screen.getByRole('tab', { name }).querySelector('[data-tone]')?.getAttribute('data-tone')
    const terms = contractTerms({ receiptsEnabled: false, visitsEnabled: false, quotesEnabled: false })
    signIn()
    fakeApi({
      'GET /me': me('Resident'), 'GET /service/contract': terms, 'GET /service/surveys': [], 'GET /finance/procurements': [],
      'GET /tickets/summary': { month, targetHours: 4, opened: 3, onTime: 2, late: 1, running: 0, overdue: 0, onTimePercent: 66 },
      'GET /building/obligations': { open: 4, overdue: 0, dueSoon: 1, pending: 0, items: [] },
    })
    const first = renderAt('/commitments')
    await screen.findByRole('tab', { name: 'Contrato (2 pedem atenção)' })
    expect(tone('Prazos (1 pede atenção)')).toBe('wait')
    expect(tone('Contrato (2 pedem atenção)')).toBe('wait')
    first.unmount()

    fakeApi({
      'GET /me': me('Resident'), 'GET /service/contract': terms, 'GET /service/surveys': [], 'GET /finance/procurements': [],
      'GET /tickets/summary': { month, targetHours: 4, opened: 3, onTime: 2, late: 0, running: 0, overdue: 1, onTimePercent: 66 },
      'GET /building/obligations': { open: 4, overdue: 1, dueSoon: 0, pending: 0, items: [] },
    })
    renderAt('/commitments')
    await screen.findByRole('tab', { name: 'Contrato (2 pedem atenção)' })
    expect(tone('Prazos (1 pede atenção)')).toBe('bad')
    expect(tone('Contrato (2 pedem atenção)')).toBe('bad')
  })

  it('obligations still to be dated ask for attention without lowering what was kept, as the report judges them', async () => {
    const tone = (name: string) => screen.getByRole('tab', { name }).querySelector('[data-tone]')?.getAttribute('data-tone')
    signIn()
    fakeApi({
      'GET /me': me('Resident'), 'GET /service/surveys': [], 'GET /finance/procurements': [],
      'GET /service/contract': contractTerms({ responseEnabled: false, receiptsEnabled: false, visitsEnabled: false, quotesEnabled: false }),
      'GET /building/obligations': { open: 5, overdue: 0, dueSoon: 0, pending: 4, items: [] },
    })
    renderAt('/commitments?tab=contract')

    expect(await screen.findByRole('tab', { name: 'Prazos (4 pedem atenção)' })).toBeInTheDocument()
    expect(tone('Prazos (4 pedem atenção)')).toBe('wait')
    const row = (await screen.findByText('Nada vencido entre 5 obrigações.')).closest('li')!
    expect(within(row).getByText('Atenção')).toBeInTheDocument()
    expect(within(row).getByText('100%')).toBeInTheDocument()
  })

  it('the deadlines open first, the contract from its tab, and the old address of the obligations opens the deadlines', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Resident'), 'GET /service/contract': contractTerms({ responseEnabled: false, receiptsEnabled: false, visitsEnabled: false, quotesEnabled: false, obligationsEnabled: false }),
      'GET /service/surveys': [], 'GET /building/obligations': nothing,
    })
    const user = userEvent.setup()
    const first = renderAt('/commitments')

    expect(await screen.findByText('Nenhuma obrigação cadastrada ainda.')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Prazos' })).toHaveAttribute('aria-selected', 'true')
    await user.click(screen.getByRole('tab', { name: 'Contrato' }))
    expect(await screen.findByText('Este contrato ainda não tem compromissos.')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Contrato' })).toHaveAttribute('aria-selected', 'true')
    first.unmount()

    renderAt('/obligations')
    expect(await screen.findByRole('tab', { name: 'Prazos' })).toHaveAttribute('aria-selected', 'true')
    expect(await screen.findByText('Nenhuma obrigação cadastrada ainda.')).toBeInTheDocument()
  })

  it('who reads only the building sees only the deadlines, and who reads only the service only the commitments', async () => {
    signIn()
    fakeApi({ 'GET /me': { ...me('Resident'), permissions: ['building:read'] }, 'GET /building/obligations': nothing })
    const first = renderAt('/commitments?tab=contract')

    expect(await screen.findByRole('tab', { name: /^Prazos/ })).toHaveAttribute('aria-selected', 'true')
    expect(screen.queryByRole('tab', { name: /^Contrato/ })).not.toBeInTheDocument()
    first.unmount()

    const calls = fakeApi({ 'GET /me': { ...me('Resident'), permissions: ['service:read'] }, 'GET /service/contract': contractTerms({ responseEnabled: false, receiptsEnabled: false, visitsEnabled: false, quotesEnabled: false }), 'GET /service/surveys': [] })
    renderAt('/commitments')

    expect(await screen.findByRole('tab', { name: /^Contrato/ })).toHaveAttribute('aria-selected', 'true')
    expect(screen.queryByRole('tab', { name: /^Prazos/ })).not.toBeInTheDocument()
    await screen.findByText('Este contrato ainda não tem compromissos.')
    expect(calls.some((c) => c.path.startsWith('/building/obligations'))).toBe(false)
  })

  it('a wide screen shows the commitments in a table', async () => {
    window.matchMedia = (query: string) => ({ ...real(query), matches: query.includes('min-width') })
    signIn()
    fakeApi({
      'GET /me': me('Resident'), 'GET /service/surveys': [], 'GET /building/obligations': { open: 3, overdue: 0, dueSoon: 1, pending: 0, items: [] },
      'GET /service/contract': contractTerms({ responseEnabled: false, receiptsEnabled: false, visitsEnabled: false, quotesEnabled: false, custom: [{ id: 'c1', text: 'Plantão no sábado', kept: true }] }),
    })
    renderAt('/commitments?tab=contract')

    const table = await screen.findByRole('table', { name: /^Compromissos de / })
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Compromisso', 'No mês', 'Situação', 'Próximo passo'])
    const deadlines = (await within(table).findByText('1 vence em breve.')).closest('tr')!
    expect(within(deadlines).getByText('Atenção')).toBeInTheDocument()
    expect(within(deadlines).getByText('100%')).toBeInTheDocument()
    expect(within(within(table).getByText('Plantão no sábado').closest('tr')!).getByText('Cumprido')).toBeInTheDocument()
  })
})

describe('contract', () => {
  const summary: TicketSummary = { month, targetHours: 8, opened: 0, onTime: 0, late: 0, running: 0, overdue: 0, onTimePercent: null }
  const statement: Statement = { month, incomeCents: 0, expenseCents: 0, resultCents: 0, expenses: 0, withReceipt: 0, receiptPercent: null, accounts: [], entries: [] }
  const contract: Contract = contractTerms({ responseHours: 8, requiredQuotes: 2, updatedAt: '2026-12-01T12:00:00Z' })
  const routes = (role: 'Resident' | 'Staff' | 'Manager') => ({
    'GET /me': me(role), 'GET /tickets/summary': summary, 'GET /finance/statement': statement, 'GET /service/visits': visits([]), 'GET /finance/procurements': [],
    'GET /building/obligations': { open: 0, overdue: 0, dueSoon: 0, pending: 0, items: [] }, 'GET /service/surveys': [], 'GET /service/contract': contract,
  })

  it('everyone reads what was promised, with the numbers of the contract', async () => {
    signIn()
    fakeApi(routes('Resident'))
    renderAt('/commitments?tab=contract')

    for (const promise of ['Responder todo chamado em até 8 horas úteis', 'Visitar o prédio toda semana', 'Mostrar o comprovante de toda despesa',
      'Levantar 2 orçamentos em cada contratação', 'Manter as obrigações do prédio em dia'])
      expect(await screen.findByText(promise)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Alterar o contrato' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Abrir o relatório do mês ›' })).toHaveAttribute('href', '/report')
  })

  it('the team does not change the contract', async () => {
    signIn()
    fakeApi(routes('Staff'))
    renderAt('/commitments?tab=contract')

    await screen.findByText('Responder todo chamado em até 8 horas úteis')
    expect(screen.queryByRole('button', { name: 'Alterar o contrato' })).not.toBeInTheDocument()
  })

  it('the manager changes the two numbers and the screen shows the new terms', async () => {
    signIn()
    let current = contract
    const calls = fakeApi({
      ...routes('Manager'),
      'GET /service/contract': () => ({ body: current }),
      'PUT /service/contract': (body) => { current = { ...(body as Contract), custom: [], updatedAt: '2026-12-08T12:00:00Z' }; return { body: current } },
    })
    const user = userEvent.setup()
    renderAt('/commitments?tab=contract')

    await user.click(await screen.findByRole('button', { name: 'Alterar o contrato' }))
    const hours = screen.getByLabelText('Horas úteis para responder um chamado')
    const quotes = screen.getByLabelText('Orçamentos em cada contratação')
    expect([hours, quotes].map((i) => (i as HTMLInputElement).value)).toEqual(['8', '2'])

    await user.clear(hours)
    await user.type(hours, '2')
    await user.clear(quotes)
    await user.type(quotes, '3')
    await user.click(screen.getByRole('button', { name: 'Salvar contrato' }))

    expect(await screen.findByText('Responder todo chamado em até 2 horas úteis')).toBeInTheDocument()
    expect(screen.getByText('Levantar 3 orçamentos em cada contratação')).toBeInTheDocument()
    expect(calls.find((c) => c.method === 'PUT')).toMatchObject({ path: '/service/contract', body: { responseHours: 2, requiredQuotes: 3 } })
    expect(screen.queryByRole('button', { name: 'Salvar contrato' })).not.toBeInTheDocument()
  })

  it('numbers out of range are refused before anything is sent, and cancelling changes nothing', async () => {
    signIn()
    const calls = fakeApi(routes('Manager'))
    const user = userEvent.setup()
    renderAt('/commitments?tab=contract')

    await user.click(await screen.findByRole('button', { name: 'Alterar o contrato' }))
    await user.clear(screen.getByLabelText('Horas úteis para responder um chamado'))
    await user.type(screen.getByLabelText('Horas úteis para responder um chamado'), '73')
    await user.clear(screen.getByLabelText('Orçamentos em cada contratação'))
    await user.click(screen.getByRole('button', { name: 'Salvar contrato' }))

    expect(await screen.findByText('Informe um número de 1 a 72.')).toBeInTheDocument()
    expect(screen.getByText('Informe um número de 1 a 5.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'PUT')).toBe(false)

    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.getByText('Responder todo chamado em até 8 horas úteis')).toBeInTheDocument()
  })

  it('shows what the server refused and keeps the form open', async () => {
    signIn()
    fakeApi({ ...routes('Manager'), 'PUT /service/contract': () => ({ status: 400, body: { title: 'O prazo de resposta deve ficar entre 1 e 72 horas úteis.', error_code: 'service.invalid_response_hours' } }) })
    const user = userEvent.setup()
    renderAt('/commitments?tab=contract')

    await user.click(await screen.findByRole('button', { name: 'Alterar o contrato' }))
    await user.click(screen.getByRole('button', { name: 'Salvar contrato' }))

    expect(await screen.findByText('O prazo de resposta deve ficar entre 1 e 72 horas úteis.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Salvar contrato' })).toBeInTheDocument()
  })
})

describe('contract as a list of the building', () => {
  const summary: TicketSummary = { month, targetHours: 4, opened: 0, onTime: 0, late: 0, running: 0, overdue: 0, onTimePercent: null }
  const statement: Statement = { month, incomeCents: 0, expenseCents: 0, resultCents: 0, expenses: 0, withReceipt: 0, receiptPercent: null, accounts: [], entries: [] }
  const written = [{ id: 'c1', text: 'Reunião mensal com o conselho', kept: true }, { id: 'c2', text: 'Plantão no sábado', kept: null }]
  const routes = (role: 'Resident' | 'Staff' | 'Manager', contract: Contract) => ({
    'GET /me': me(role), 'GET /tickets/summary': summary, 'GET /finance/statement': statement, 'GET /service/visits': visits([]), 'GET /finance/procurements': [],
    'GET /building/obligations': { open: 0, overdue: 0, dueSoon: 0, pending: 0, items: [] }, 'GET /service/surveys': [], 'GET /service/contract': contract,
  })

  it('shows only what this building was promised and asks nothing about the rest', async () => {
    signIn()
    const calls = fakeApi(routes('Resident', contractTerms({ responseEnabled: false, receiptsEnabled: false, obligationsEnabled: false, visitsCount: 2, visitsPeriod: 'Month', custom: written })))
    renderAt('/commitments?tab=contract')

    await screen.findByText('Fazer 2 visitas ao prédio todo mês')
    expect(names(await commitmentRows())).toEqual(['2 visitas por mês', 'Orçamentos em cada contratação', 'Reunião mensal com o conselho', 'Plantão no sábado', 'Satisfação dos moradores'])
    // The deadlines are still asked once, for the number on their tab; the contract itself asks nothing about them.
    const paths = calls.map((c) => c.path)
    expect(paths.some((p) => p.startsWith('/tickets/summary') || p.startsWith('/finance/statement'))).toBe(false)
    expect(paths.filter((p) => p.startsWith('/building/obligations'))).toHaveLength(1)
  })

  it('says a monthly visit promise in visits made, not in weeks', async () => {
    signIn()
    fakeApi({
      ...routes('Resident', contractTerms({ visitsCount: 2, visitsPeriod: 'Month' })),
      'GET /service/visits': visits([], { kept: 0, missed: 1, keptPercent: 50, required: 2, period: 'Month', monthVisits: 1 }),
    })
    renderAt('/commitments?tab=contract')

    expect(await screen.findByText('1 de 2 visitas feitas no mês.')).toBeInTheDocument()
    expect(screen.getByText('O mês terminou sem as visitas prometidas.')).toBeInTheDocument()
  })

  it('a contract without commitments says so', async () => {
    signIn()
    fakeApi(routes('Resident', contractTerms({ responseEnabled: false, visitsEnabled: false, receiptsEnabled: false, quotesEnabled: false, obligationsEnabled: false })))
    renderAt('/commitments?tab=contract')

    expect(await screen.findByText('Este contrato ainda não tem compromissos.')).toBeInTheDocument()
    expect(names(await commitmentRows())).toEqual(['Satisfação dos moradores'])
  })

  it('everyone reads how each written commitment was marked, and only the manager marks', async () => {
    signIn()
    fakeApi(routes('Staff', contractTerms({ custom: written })))
    renderAt('/commitments?tab=contract')

    const rows = await commitmentRows()
    const meeting = rows.find((li) => li.querySelector('b')?.textContent === 'Reunião mensal com o conselho')!
    const duty = rows.find((li) => li.querySelector('b')?.textContent === 'Plantão no sábado')!
    expect(within(meeting).getByText('Cumprido')).toBeInTheDocument()
    expect(within(duty).getByText('Sem marcação')).toBeInTheDocument()
    expect(within(duty).getByText('Marcado pelo síndico a cada mês')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Marcar / })).not.toBeInTheDocument()
  })

  it('the manager marks a written commitment for the month on screen and takes the mark back', async () => {
    signIn()
    let current = contractTerms({ custom: written })
    const set = (id: string, body: unknown) => {
      current = { ...current, custom: current.custom.map((c) => (c.id === id ? { ...c, kept: (body as { kept: boolean | null }).kept } : c)) }
      return { body: current }
    }
    const calls = fakeApi({
      ...routes('Manager', current),
      'GET /service/contract': () => ({ body: current }),
      [`PUT /service/commitments/c2/marks/${month}`]: (body) => set('c2', body),
      [`PUT /service/commitments/c1/marks/${month}`]: (body) => set('c1', body),
    })
    const user = userEvent.setup()
    renderAt('/commitments?tab=contract')

    await user.click(await screen.findByRole('button', { name: 'Marcar "Plantão no sábado" como não cumprido' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Marcar "Plantão no sábado" como não cumprido' })).toHaveAttribute('aria-pressed', 'true'))
    expect(screen.getByText('Não cumprido')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Marcar "Reunião mensal com o conselho" como cumprido' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Marcar "Reunião mensal com o conselho" como cumprido' })).toHaveAttribute('aria-pressed', 'false'))
    expect(calls.filter((c) => c.method === 'PUT').map((c) => [c.path, c.body])).toEqual([
      [`/service/commitments/c2/marks/${month}`, { kept: false }], [`/service/commitments/c1/marks/${month}`, { kept: null }],
    ])
  })

  it('the manager turns commitments off, changes the visits and rewrites the written list in one save', async () => {
    signIn()
    const calls = fakeApi({ ...routes('Manager', contractTerms({ custom: written })), 'PUT /service/contract': () => ({ body: contractTerms() }) })
    const user = userEvent.setup()
    renderAt('/commitments?tab=contract')

    await user.click(await screen.findByRole('button', { name: 'Alterar o contrato' }))
    await user.click(screen.getByRole('checkbox', { name: 'Mostrar o comprovante de toda despesa' }))
    await user.click(screen.getByRole('checkbox', { name: 'Levantar orçamentos em cada contratação' }))
    await user.clear(screen.getByLabelText('Número de visitas'))
    await user.type(screen.getByLabelText('Número de visitas'), '2')
    await choose(user, 'Visitas contadas por', 'Mês')
    await user.click(screen.getByRole('button', { name: 'Remover o compromisso 1' }))
    await user.clear(screen.getByLabelText('Compromisso 1'))
    await user.type(screen.getByLabelText('Compromisso 1'), 'Plantão no domingo')
    await user.click(screen.getByRole('button', { name: 'Adicionar compromisso' }))
    await user.type(screen.getByLabelText('Compromisso 2'), 'Relatório até o dia 10')
    await user.click(screen.getByRole('button', { name: 'Salvar contrato' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({
      responseEnabled: true, responseHours: 4, visitsEnabled: true, visitsCount: 2, visitsPeriod: 'Month', receiptsEnabled: false,
      quotesEnabled: false, requiredQuotes: 3, obligationsEnabled: true,
      custom: [{ id: 'c2', text: 'Plantão no domingo' }, { text: 'Relatório até o dia 10' }],
    }))
  })

  it('refuses an empty written commitment and more than seven visits a week before sending', async () => {
    signIn()
    const calls = fakeApi(routes('Manager', contractTerms()))
    const user = userEvent.setup()
    renderAt('/commitments?tab=contract')

    await user.click(await screen.findByRole('button', { name: 'Alterar o contrato' }))
    await user.clear(screen.getByLabelText('Número de visitas'))
    await user.type(screen.getByLabelText('Número de visitas'), '8')
    await user.click(screen.getByRole('button', { name: 'Adicionar compromisso' }))
    await user.click(screen.getByRole('button', { name: 'Salvar contrato' }))

    expect(await screen.findByText('Escreva o compromisso.')).toBeInTheDocument()
    expect(screen.getByText('Informe um número de 1 a 7.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'PUT')).toBe(false)
  })

  it('the report brings the written commitments and leaves out what was not promised', async () => {
    signIn()
    fakeApi({ ...routes('Resident', contractTerms({ responseEnabled: false, quotesEnabled: false, custom: written })), 'GET /finance/procurements': [] })
    renderAt('/report')

    await screen.findByText('1 de 2 compromissos cumpridos no mês.')
    expect(screen.getAllByRole('row').slice(1).map((r) => [r.children[0]?.textContent, r.children[2]?.textContent])).toEqual([
      ['Visitar o prédio toda semana', 'Não cumprido'], ['Mostrar o comprovante de toda despesa', 'Sem o que medir'],
      ['Manter as obrigações do prédio em dia', 'Sem o que medir'], ['Reunião mensal com o conselho', 'Cumprido'], ['Plantão no sábado', 'Sem o que medir'],
    ])
  })
})
