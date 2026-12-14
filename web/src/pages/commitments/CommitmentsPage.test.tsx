import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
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

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:photo')
})

describe('commitments', () => {
  const summary: TicketSummary = { month, targetHours: 4, opened: 12, onTime: 9, late: 0, running: 2, overdue: 1, onTimePercent: 90 }
  const statement: Statement = { month, incomeCents: 0, expenseCents: 0, resultCents: 0, expenses: 4, withReceipt: 3, receiptPercent: 75, accounts: [], entries: [] }
  const obligations: Obligations = { open: 5, overdue: 2, dueSoon: 1, items: [] }
  const numbers = () => screen.getAllByRole('heading', { level: 2 }).map((h) => h.closest('section')?.querySelector('b')?.textContent ?? null)

  it('shows each promise with its number for the month and how things stand today', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Resident'), 'GET /tickets/summary': summary, 'GET /finance/statement': statement,
      'GET /service/visits': visits([], { kept: 2, missed: 1, keptPercent: 66 }), 'GET /building/obligations': obligations, 'GET /service/contract': contractTerms(),
      'GET /service/surveys': [survey({ id: 's2', title: 'Pesquisa de janeiro' }), survey({ closedAt: '2026-12-15T12:00:00Z', answers: 3, result })],
    })
    renderAt('/commitments')

    expect(await screen.findByText('9 de 10 chamados respondidos em até 4 horas úteis.')).toBeInTheDocument()
    expect(await screen.findByText('3 de 4 despesas com comprovante (75%).')).toBeInTheDocument()
    expect(await screen.findByText('2 de 3 semanas com visita (66%).')).toBeInTheDocument()
    expect(await screen.findByText('2 obrigações vencidas.')).toBeInTheDocument()
    expect(await screen.findByText('66% satisfeitos em "Pesquisa de dezembro", com 3 respostas.')).toBeInTheDocument()
    expect(screen.getByText('1 atrasado sem resposta.')).toBeInTheDocument()
    expect(numbers()).toEqual(['90%', '75%', '66%', null, '2', '4,0'])
    expect(screen.getByText('vencidas')).toBeInTheDocument()
    expect(screen.getByText('de 5')).toBeInTheDocument()
    for (const [name, href] of [['Ver chamados ›', '/tickets'], ['Ver contas ›', '/accounts'], ['Ver visitas ›', '/visits'], ['Ver obrigações ›', '/obligations'], ['Ver pesquisas ›', '/survey']] as const)
      expect(screen.getByRole('link', { name })).toHaveAttribute('href', href)
    expect(screen.getByRole('link', { name: 'Compromissos' })).toHaveAttribute('href', '/commitments')
  })

  it('shows a dash where there is nothing to measure yet', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Resident'),
      'GET /tickets/summary': { ...summary, onTime: 0, overdue: 0, onTimePercent: null },
      'GET /finance/statement': { ...statement, expenses: 0, withReceipt: 0, receiptPercent: null },
      'GET /service/visits': visits([], { kept: 0, missed: 0, keptPercent: null }),
      'GET /building/obligations': { open: 0, overdue: 0, dueSoon: 0, items: [] }, 'GET /service/surveys': [survey()], 'GET /service/contract': contractTerms(),
    })
    renderAt('/commitments')

    expect(await screen.findByText('Nenhum chamado chegou ao prazo neste mês.')).toBeInTheDocument()
    expect(await screen.findByText('Nenhuma despesa neste mês.')).toBeInTheDocument()
    expect(await screen.findByText('Nenhuma semana foi avaliada ainda.')).toBeInTheDocument()
    expect(await screen.findByText('Nenhuma obrigação cadastrada ainda.')).toBeInTheDocument()
    expect(await screen.findByText('Nenhuma pesquisa encerrada ainda.')).toBeInTheDocument()
    expect(numbers()).toEqual(['—', '—', '—', null, '0', '—'])
  })

  it('asks the three monthly numbers again for the month the reader picks', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Resident'), 'GET /tickets/summary': summary, 'GET /finance/statement': statement, 'GET /service/visits': visits([]),
      'GET /building/obligations': obligations, 'GET /service/surveys': [], 'GET /service/contract': contractTerms(),
    })
    const user = userEvent.setup()
    renderAt('/commitments')

    await screen.findByText('3 de 4 despesas com comprovante (75%).')
    await user.click(screen.getByRole('button', { name: 'Mês anterior' }))

    const previous = shiftMonth(month, -1)
    await waitFor(() => expect(calls.map((c) => c.path)).toEqual(expect.arrayContaining([
      `/tickets/summary?month=${previous}`, `/finance/statement?month=${previous}`, `/service/visits?month=${previous}`,
    ])))
  })
})

describe('contract', () => {
  const summary: TicketSummary = { month, targetHours: 8, opened: 0, onTime: 0, late: 0, running: 0, overdue: 0, onTimePercent: null }
  const statement: Statement = { month, incomeCents: 0, expenseCents: 0, resultCents: 0, expenses: 0, withReceipt: 0, receiptPercent: null, accounts: [], entries: [] }
  const contract: Contract = contractTerms({ responseHours: 8, requiredQuotes: 2, updatedAt: '2026-12-01T12:00:00Z' })
  const routes = (role: 'Resident' | 'Staff' | 'Manager') => ({
    'GET /me': me(role), 'GET /tickets/summary': summary, 'GET /finance/statement': statement, 'GET /service/visits': visits([]),
    'GET /building/obligations': { open: 0, overdue: 0, dueSoon: 0, items: [] }, 'GET /service/surveys': [], 'GET /service/contract': contract,
  })
  const promised = () => within(screen.getByText('O que foi prometido').closest('div')!.parentElement!).getAllByRole('listitem').map((li) => li.textContent)

  it('everyone reads what was promised, with the numbers of the contract', async () => {
    signIn()
    fakeApi(routes('Resident'))
    renderAt('/commitments')

    await screen.findByText('Responder todo chamado em até 8 horas úteis')
    expect(promised()).toEqual([
      'Responder todo chamado em até 8 horas úteis', 'Visitar o prédio toda semana', 'Mostrar o comprovante de toda despesa',
      'Levantar 2 orçamentos em cada contratação', 'Manter as obrigações do prédio em dia',
    ])
    expect(screen.getByRole('heading', { name: 'Resposta em 8 horas úteis' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Alterar o contrato' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Abrir o relatório do mês ›' })).toHaveAttribute('href', '/report')
  })

  it('the team does not change the contract', async () => {
    signIn()
    fakeApi(routes('Staff'))
    renderAt('/commitments')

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
    renderAt('/commitments')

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
    renderAt('/commitments')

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
    renderAt('/commitments')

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
    'GET /me': me(role), 'GET /tickets/summary': summary, 'GET /finance/statement': statement, 'GET /service/visits': visits([]),
    'GET /building/obligations': { open: 0, overdue: 0, dueSoon: 0, items: [] }, 'GET /service/surveys': [], 'GET /service/contract': contract,
  })
  const promised = () => within(screen.getByText('O que foi prometido').closest('div')!.parentElement!).getAllByRole('listitem').map((li) => li.textContent)
  const cards = () => screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)

  it('shows only what this building was promised and asks nothing about the rest', async () => {
    signIn()
    const calls = fakeApi(routes('Resident', contractTerms({ responseEnabled: false, receiptsEnabled: false, obligationsEnabled: false, visitsCount: 2, visitsPeriod: 'Month', custom: written })))
    renderAt('/commitments')

    await screen.findByText('Fazer 2 visitas ao prédio todo mês')
    expect(promised()).toEqual(['Fazer 2 visitas ao prédio todo mês', 'Levantar 3 orçamentos em cada contratação', 'Reunião mensal com o conselho', 'Plantão no sábado'])
    expect(cards()).toEqual(['2 visitas por mês', 'Outros compromissos do contrato', 'Como está hoje', 'Satisfação dos moradores'])
    const paths = calls.map((c) => c.path)
    expect(paths.some((p) => p.startsWith('/tickets/summary') || p.startsWith('/finance/statement') || p.startsWith('/building/obligations'))).toBe(false)
  })

  it('says a monthly visit promise in visits made, not in weeks', async () => {
    signIn()
    fakeApi({
      ...routes('Resident', contractTerms({ visitsCount: 2, visitsPeriod: 'Month' })),
      'GET /service/visits': visits([], { kept: 0, missed: 1, keptPercent: 50, required: 2, period: 'Month', monthVisits: 1 }),
    })
    renderAt('/commitments')

    expect(await screen.findByText('1 de 2 visitas feitas no mês.')).toBeInTheDocument()
    expect(screen.getByText('O mês terminou sem as visitas prometidas.')).toBeInTheDocument()
  })

  it('a contract without commitments says so', async () => {
    signIn()
    fakeApi(routes('Resident', contractTerms({ responseEnabled: false, visitsEnabled: false, receiptsEnabled: false, quotesEnabled: false, obligationsEnabled: false })))
    renderAt('/commitments')

    expect(await screen.findByText('Este contrato ainda não tem compromissos.')).toBeInTheDocument()
    expect(cards()).toEqual(['Como está hoje', 'Satisfação dos moradores'])
  })

  it('everyone reads how each written commitment was marked, and only the manager marks', async () => {
    signIn()
    fakeApi(routes('Staff', contractTerms({ custom: written })))
    renderAt('/commitments')

    const section = (await screen.findByRole('heading', { name: 'Outros compromissos do contrato' })).closest('section')!
    expect(within(section).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Reunião mensal com o conselhoCumprido', 'Plantão no sábadoSem marcação'])
    expect(within(section).queryByRole('button')).not.toBeInTheDocument()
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
    renderAt('/commitments')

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
    renderAt('/commitments')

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
    renderAt('/commitments')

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
