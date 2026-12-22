import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, beforeEach, vi } from 'vitest'
import type { Notice, Obligation, Obligations, Poll, Reservation, Statement, Survey, Ticket, TicketOverview } from '../../api/types'
import { features } from '../../app/features'
import { currentMonth, shiftMonth, todayISO } from '../../lib/dates'
import { contractTerms, fakeApi, me, renderAt, signIn } from '../../test/server'

const today = todayISO()
const month = currentMonth()
const before = shiftMonth(month, -1)

const shift = (days: number) => new Date(Date.parse(`${today}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10)
const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString()

function obligation(overrides: Partial<Obligation> = {}): Obligation {
  return {
    id: 'o1', title: 'Laudo do elevador', category: 'Inspection', dueDate: shift(-10), recurrenceMonths: 12, notes: '', state: 'Overdue',
    leadDays: 30, lastDoneOn: null, cancelReason: null, catalogKey: null, source: null, basis: null, completions: [], ...overrides,
  }
}

function obligations(items: Obligation[], counts: Partial<Obligations> = {}): Obligations {
  return { open: items.filter((o) => o.state !== 'Closed').length, overdue: 1, dueSoon: 1, pending: 0, items, ...counts }
}

const notice = (id: string, title: string, body = 'Quinta, das 9h às 12h.'): Notice => ({ id, title, body, publishedAt: new Date().toISOString() })

function survey(overrides: Partial<Survey> = {}): Survey {
  return { id: 's1', title: 'Pesquisa de dezembro', openedAt: '2026-12-01T12:00:00Z', closedAt: null, answers: 0, myScore: null, myComment: null, result: null, ...overrides }
}

function ticket(overrides: Partial<Ticket> = {}): Ticket {
  return {
    id: 't1', number: 101, subject: 'Vazamento na garagem', category: 'Maintenance', status: 'Open', openedByUserId: 'u2',
    openedAt: hoursAgo(30), responseDueAt: hoursAgo(26), firstResponseAt: null, resolvedAt: null, responseState: 'Overdue', urgent: false, alertedAt: null, ...overrides,
  }
}

function reservation(overrides: Partial<Reservation> = {}): Reservation {
  return {
    id: 'r1', areaId: 'a1', areaName: 'Salão de festas', userId: 'u2', date: shift(5), shift: '', shiftHours: '', note: '',
    status: 'Pending', answer: '', createdAt: hoursAgo(2), mine: false, ...overrides,
  }
}

function statement(overrides: Partial<Statement> = {}): Statement {
  return { month, incomeCents: 5_000_000, expenseCents: 4_000_000, resultCents: 1_000_000, expenses: 3, withReceipt: 3, receiptPercent: 100, accounts: [], entries: [], ...overrides }
}

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:photo')
})

const summary = { month: '2026-12', targetHours: 4, opened: 5, onTime: 2, late: 1, running: 1, overdue: 1, onTimePercent: 50 }

const overview: TicketOverview = {
  days: 90, stalledDays: 7, stalled: 1, opened: 12, resolved: 9, averageResolutionHours: 30,
  oldest: [{ id: 't9', number: 90, subject: 'Infiltração no salão', status: 'Answered', openedAt: hoursAgo(24 * 12) }],
  byCategory: [{ category: 'Maintenance', count: 8 }, { category: 'Neighbors', count: 4 }],
}

/** Everything the team home asks for, with a little waiting in each part. */
function teamApi(extra: Record<string, object> = {}) {
  return fakeApi({
    'GET /me': me('Manager'),
    'GET /tickets': [
      ticket(),
      ticket({ id: 't2', number: 102, subject: 'Portão não fecha', responseState: 'Running', responseDueAt: new Date(Date.now() + 3_600_000).toISOString() }),
      ticket({ id: 't3', number: 103, subject: 'Barulho', status: 'Resolved', firstResponseAt: hoursAgo(20), resolvedAt: hoursAgo(10), responseState: 'OnTime' }),
    ],
    'GET /tickets/summary': summary,
    [`GET /tickets/summary?month=${before}`]: { ...summary, month: before, opened: 3, onTimePercent: 40 },
    'GET /tickets/overview': overview,
    'GET /conversations/summary': { days: 30, people: 14, messages: 80, answered: 20, noAnswer: 1, requestsOpened: 3, unanswered: [{ userId: 'u7', text: 'Pode ter churrasco no domingo?', at: hoursAgo(5) }] },
    'GET /building/reservations': [reservation(), reservation({ id: 'r2', status: 'Confirmed', areaName: 'Churrasqueira' })],
    'GET /building/obligations': obligations([obligation(), obligation({ id: 'o2', title: 'Seguro do prédio', state: 'Ok', dueDate: shift(200) })], { overdue: 1, dueSoon: 0 }),
    'GET /service/contract': contractTerms({ custom: [{ id: 'c1', text: 'Reunião mensal com o conselho', kept: false }] }),
    'GET /dashboard': { units: 4, unitsWithoutResident: 1, residents: 3 },
    'GET /finance/statement': statement(),
    [`GET /finance/statement?month=${before}`]: statement({ month: before, expenseCents: 2_000_000 }),
    'GET /finance/panel': { lastImportAt: null, accounts: [{ account: '', balanceCents: 4_130_000, balanceOn: shift(-3), reserveFundCents: null, eventsFundCents: null, delinquencyCents: 120_000 }] },
    ...extra,
  })
}

describe('first step of a building', () => {
  const answers = { hasElevator: false, hasPipedGas: true, hasGenerator: false, hasPool: false, hasOwnStaff: false }

  it('asks what the building has, registers the obligations and shows them to be dated', async () => {
    signIn()
    const calls = teamApi({ 'GET /building/profile': { ...answers, onboarded: false }, 'POST /building/onboarding': { added: 12 } })
    const user = userEvent.setup()
    renderAt('/')

    const card = (await screen.findByRole('heading', { name: 'Primeiro passo: o que o prédio tem?' })).closest('section')!
    expect(within(card).getByRole('checkbox', { name: 'Gás encanado' })).toBeChecked()
    await user.click(within(card).getByRole('checkbox', { name: 'Elevador' }))
    await user.click(within(card).getByRole('button', { name: 'Registrar as obrigações' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'POST')).toMatchObject({ path: '/building/onboarding', body: { ...answers, hasElevator: true } }))
    expect(await screen.findByRole('tab', { name: /^Prazos/ })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('status')).toHaveTextContent('12 prazos adicionados à agenda.')
  })

  it('says why the obligations were not registered and keeps the answers', async () => {
    signIn()
    teamApi({ 'GET /building/profile': { ...answers, onboarded: false }, 'POST /building/onboarding': () => ({ status: 409, body: { title: 'A agenda mudou.', error_code: 'building.agenda_changed' } }) })
    const user = userEvent.setup()
    renderAt('/')

    await user.click(await screen.findByRole('checkbox', { name: 'Piscina' }))
    await user.click(screen.getByRole('button', { name: 'Registrar as obrigações' }))

    expect(await screen.findByText('A agenda mudou.')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Piscina' })).toBeChecked()
  })

  it('is gone once done', async () => {
    signIn()
    const calls = teamApi({ 'GET /building/profile': { ...answers, onboarded: true } })
    renderAt('/')

    await screen.findByRole('list', { name: 'Para resolver' })
    await waitFor(() => expect(calls.some((c) => c.path === '/building/profile')).toBe(true))
    expect(screen.queryByText('Primeiro passo: o que o prédio tem?')).not.toBeInTheDocument()
  })
})

describe('home of the team', () => {
  it('puts an urgent request at the very top of what waits for the team, answered or not, until it is resolved', async () => {
    signIn()
    teamApi({
      'GET /tickets': [
        ticket(),
        ticket({ id: 't5', number: 105, subject: 'Cheiro de gás no hall', status: 'Answered', responseState: 'OnTime', firstResponseAt: hoursAgo(1), urgent: true, alertedAt: hoursAgo(2) }),
        ticket({ id: 't6', number: 106, subject: 'Elevador parado', status: 'Resolved', responseState: 'OnTime', resolvedAt: hoursAgo(1), urgent: true }),
      ],
    })
    renderAt('/')

    const list = await screen.findByRole('list', { name: 'Para resolver' })
    await within(list).findByText('Cheiro de gás no hall')
    const rows = within(list).getAllByRole('link')
    expect(rows[0]).toHaveTextContent('Cheiro de gás no hall')
    expect(rows[0]).toHaveTextContent('Chamado urgente · Respondido')
    expect(rows[1]).toHaveTextContent('Vazamento na garagem')
    expect(within(list).queryByText('Elevador parado')).not.toBeInTheDocument()
  })

  it('opens with what waits for the team, the late first, each leading to where it is handled', async () => {
    signIn()
    teamApi()
    const user = userEvent.setup()
    renderAt('/')

    expect(await screen.findByRole('heading', { level: 1, name: 'Início' })).toBeInTheDocument()
    const list = await screen.findByRole('list', { name: 'Para resolver' })
    expect(await screen.findByText('8 itens')).toBeInTheDocument()
    const rows = within(list).getAllByRole('link')
    // Red first: the late request, the overdue obligation and the commitment not kept.
    expect(rows[0]).toHaveTextContent('Vazamento na garagem')
    expect(rows[0]).toHaveAttribute('href', '/tickets/t1')
    expect(rows[1]).toHaveAttribute('href', '/commitments?tab=deadlines')
    expect(rows[2]).toHaveTextContent('Reunião mensal com o conselho')
    expect(rows).toHaveLength(5)

    await user.click(screen.getByRole('button', { name: 'Mostrar todos os 8' }))
    const all = within(list).getAllByRole('link').map((row) => row.getAttribute('href'))
    expect(all).toEqual(['/tickets/t1', '/commitments?tab=deadlines', '/commitments?tab=contract', '/tickets/t2', '/tickets/t9', '/reservations', '/conversations/u7', '/units'])
    expect(within(list).getByText('Salão de festas', { exact: false })).toBeInTheDocument()
    expect(within(list).getByText('1 unidade sem ninguém vinculado')).toBeInTheDocument()
    expect(within(list).queryByText('Churrasqueira', { exact: false })).not.toBeInTheDocument()
  })

  it('shows the numbers of the month with how they moved since the month before', async () => {
    signIn()
    teamApi()
    renderAt('/')

    const opened = await screen.findByRole('link', { name: /Chamados abertos no mês/ })
    await waitFor(() => expect(opened).toHaveTextContent('▲ 2'))
    expect(opened).toHaveTextContent('5')
    expect(opened).toHaveTextContent('2 sem resposta')
    expect(screen.getByRole('link', { name: /Respondidos no prazo/ })).toHaveTextContent('▲ 10 pts')
    expect(await screen.findByRole('link', { name: /Saldo das contas/ })).toHaveAttribute('href', '/accounts/panel')
    expect(screen.getByRole('link', { name: /Inadimplência/ })).toHaveTextContent('no último extrato')
    expect(screen.getByRole('link', { name: /Reservas marcadas/ })).toHaveTextContent('1 para aprovar')
    expect(screen.getByRole('link', { name: /Obrigações em dia/ })).toHaveTextContent('1 de 2')
    // The tiles follow the order of the approved layout: money, requests, answer, late fees, bookings, obligations.
    const tiles = screen.getAllByRole('link').filter((link) => /Saldo das contas|Chamados abertos no mês|Respondidos no prazo|Inadimplência|Reservas marcadas|Obrigações em dia/.test(link.textContent ?? ''))
    expect(tiles.map((tile) => tile.getAttribute('href'))).toEqual(['/accounts/panel', '/tickets', '/commitments?tab=contract', '/accounts/panel', '/reservations', '/commitments?tab=deadlines'])
  })

  it('lays the tiles, then the two charts, then what waits and the summary, each chart with its numbers in a table', async () => {
    signIn()
    teamApi()
    renderAt('/')

    const weeks = await screen.findByRole('figure', { name: 'Abertos e resolvidos nas últimas 8 semanas' })
    const money = await screen.findByRole('figure', { name: 'Últimos 6 meses, em reais' })
    await screen.findByRole('list', { name: 'Resumo do prédio' })
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent))
      .toEqual(['Chamados por semana', 'Entradas e saídas', 'Para resolver', 'Resumo do prédio'])
    expect(screen.getByRole('link', { name: 'Ver chamados' })).toHaveAttribute('href', '/tickets')
    expect(screen.getByRole('link', { name: 'Abrir contas' })).toHaveAttribute('href', '/accounts')

    // The card names the chart, so there is no line above it, no title on the axes and nothing to open under it.
    expect(screen.queryByText('Ver os números')).not.toBeInTheDocument()
    expect(screen.queryByText('Semana de', { selector: 'text, tspan' })).not.toBeInTheDocument()
    const table = within(money).getByRole('table', { name: 'Últimos 6 meses, em reais' })
    expect(within(table).getByRole('columnheader', { name: 'Entradas' })).toBeInTheDocument()
    expect(within(table).getAllByRole('cell', { name: 'R$ 50 mil' })).not.toHaveLength(0)
    // Out of sight and out of the tab order: the table is there for screen readers.
    expect(within(weeks).getByRole('region')).not.toHaveAttribute('tabindex')
  })

  it('sums the building up from its numbers and says it was not written by the assistant', async () => {
    signIn()
    teamApi()
    renderAt('/')

    const lines = await screen.findByRole('list', { name: 'Resumo do prédio' })
    expect(await within(lines).findByText('2 chamados sem resposta')).toBeInTheDocument()
    expect(within(lines).getByText('1 passou do prazo')).toBeInTheDocument()
    expect(await within(lines).findByText('A assistente respondeu 20 dúvidas sem a equipe')).toBeInTheDocument()
    expect(within(lines).getByText('Mais sobre Manutenção (8) · 9 resolvidos')).toBeInTheDocument()
    expect(within(lines).getByText('1 obrigação vencida.')).toBeInTheDocument()
    expect(await within(lines).findByText('100% acima do mês anterior')).toBeInTheDocument()
    expect(screen.getByText('Montado com os números do sistema, não escrito pela assistente.')).toBeInTheDocument()
  })

  it('leaves the accounts out when they are switched off, without asking for them', async () => {
    features.accounts = false
    signIn()
    const calls = teamApi()
    renderAt('/')

    expect(await screen.findByRole('link', { name: /Chamados abertos no mês/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Saldo das contas/ })).not.toBeInTheDocument()
    expect(calls.some((c) => c.path.startsWith('/finance'))).toBe(false)
  })

  it('says when nothing waits for the team', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Staff'), 'GET /tickets': [], 'GET /building/obligations': obligations([], { open: 0, overdue: 0, dueSoon: 0 }) })
    renderAt('/')

    expect(await screen.findByText('Nada está esperando pela equipe agora.')).toBeInTheDocument()
  })
})

describe('home of a resident', () => {
  it('shows the own requests, the next booking and the unit', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Resident', 'Marina Dias'),
      'GET /my/units': [{ id: 'un1', part: '', block: '', number: '101', kind: 'Tenant' }],
      'GET /tickets': [ticket({ status: 'Open' }), ticket({ id: 't2', subject: 'Lâmpada', status: 'Answered', responseState: 'OnTime' })],
      'GET /building/reservations': [reservation({ mine: true })],
    })
    renderAt('/')

    expect(await screen.findByRole('heading', { level: 1, name: 'Olá, Marina' })).toBeInTheDocument()
    expect(await screen.findByText('Unidade 101 (Inquilino) · Residencial Jacarandá')).toBeInTheDocument()
    const mine = await screen.findByRole('link', { name: /Meus chamados em aberto/ })
    expect(mine).toHaveTextContent('2')
    expect(mine).toHaveTextContent('1 aguardando a equipe')
    expect(await screen.findByRole('link', { name: /Minha próxima reserva/ })).toHaveTextContent('Salão de festas · aguardando aprovação')
    expect(screen.getByRole('link', { name: 'Abrir chamado' })).toHaveAttribute('href', '/tickets')
    expect(screen.queryByRole('list', { name: 'Para resolver' })).not.toBeInTheDocument()
  })

  it('shows the latest three notices and how the obligations stand', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Resident'), 'GET /my/units': [],
      'GET /building/notices': [notice('n1', 'Falta de água'), notice('n2', 'Dedetização'), notice('n3', 'Assembleia'), notice('n4', 'Aviso antigo')],
      'GET /building/obligations': obligations([obligation()], { open: 5, overdue: 2, dueSoon: 0 }),
    })
    renderAt('/')

    expect(await screen.findByText('Falta de água')).toBeInTheDocument()
    expect(screen.getByText('Assembleia')).toBeInTheDocument()
    expect(screen.queryByText('Aviso antigo')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver todos os avisos' })).toHaveAttribute('href', '/notices')
    expect(await screen.findByText('2 obrigações vencidas.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver obrigações' })).toHaveAttribute('href', '/commitments?tab=deadlines')
    expect(screen.getByText('Você não está vinculado a uma unidade deste condomínio.')).toBeInTheDocument()
  })

  it('the team does not count the obligations to be dated as up to date', async () => {
    signIn()
    teamApi({ 'GET /building/obligations': obligations([obligation({ dueDate: null, state: 'Pending' })], { open: 4, overdue: 0, dueSoon: 1, pending: 2 }) })
    renderAt('/')

    const tile = await screen.findByRole('link', { name: /Obrigações em dia/ })
    expect(tile).toHaveTextContent('1 de 4')
    expect(tile).toHaveTextContent('3 pedem atenção')
  })

  it('counts the obligations still to be dated apart, neither overdue nor up to date', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Resident'), 'GET /my/units': [], 'GET /building/notices': [],
      'GET /building/obligations': obligations([obligation({ dueDate: null, state: 'Pending' })], { open: 4, overdue: 0, dueSoon: 0, pending: 3 }),
    })
    renderAt('/')

    expect(await screen.findByText('Nada vencido entre 4 obrigações.')).toBeInTheDocument()
    expect(screen.getByText('3 a informar.')).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Para resolver' })).not.toBeInTheDocument()
  })

  it('shows no notices card when there is none', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /my/units': [], 'GET /building/notices': [], 'GET /building/obligations': obligations([], { overdue: 0, dueSoon: 0 }) })
    renderAt('/')

    expect(await screen.findByText('Nenhuma obrigação cadastrada ainda.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Ver todos os avisos' })).not.toBeInTheDocument()
  })
})

describe('survey on the home screen', () => {
  it('invites a resident who has not answered the open survey', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /my/units': [], 'GET /service/surveys': [survey()] })
    renderAt('/')

    expect(await screen.findByText('"Pesquisa de dezembro" espera a sua resposta. Leva um minuto.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Responder a pesquisa' })).toHaveAttribute('href', '/survey')
  })

  it('does not invite who already answered, nor the team that is being evaluated', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /my/units': [], 'GET /service/surveys': [survey({ myScore: 4 })] })
    const first = renderAt('/')
    await screen.findByText('Você não está vinculado a uma unidade deste condomínio.')
    expect(screen.queryByText('Pesquisa de satisfação aberta')).not.toBeInTheDocument()
    first.unmount()

    const calls = fakeApi({ 'GET /me': me('Staff'), 'GET /service/surveys': [survey()] })
    renderAt('/')
    await screen.findByRole('heading', { level: 1, name: 'Início' })
    expect(screen.queryByText('Pesquisa de satisfação aberta')).not.toBeInTheDocument()
    expect(calls.some((c) => c.path === '/service/surveys')).toBe(false)
  })
})

describe('polls on the home screen', () => {
  function poll(overrides: Partial<Poll> = {}): Poll {
    return {
      id: 'p1', question: 'Reformar o jardim este ano?', explanation: '', counting: 'Unit', ownersOnly: false, openedAt: '2026-12-10T12:00:00Z',
      lastDay: '2026-12-20', endsAt: '2026-12-20T23:00:00Z', isOpen: true, closedAt: null, options: [{ id: 'yes', text: 'Sim' }, { id: 'no', text: 'Não' }],
      voted: 3, voters: 12, result: null, mine: [{ voterId: 'unit-101', voted: false, optionId: null }], ...overrides,
    }
  }

  it('asks a resident for the vote still missing and leads to the polls', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Resident'), 'GET /my/units': [],
      'GET /building/polls': [
        poll(),
        poll({ id: 'p2', question: 'Mudar o horário da piscina?', lastDay: '2026-12-22', mine: [{ voterId: 'unit-101', voted: true, optionId: 'no' }] }),
        poll({ id: 'p3', question: 'Pintar a fachada?', mine: [] }),
        poll({ id: 'p0', question: 'Trocar a portaria?', isOpen: false, closedAt: '2026-12-05T15:00:00Z' }),
      ],
    })
    renderAt('/')

    const card = within((await screen.findByRole('heading', { name: 'Enquetes abertas' })).closest('section')!)
    expect(card.getAllByRole('listitem').map((i) => i.textContent)).toEqual([
      'Reformar o jardim este ano?Encerra em 20/12/2026 às 20h · Esperando o seu voto',
      'Mudar o horário da piscina?Encerra em 22/12/2026 às 20h · Você votou',
      'Pintar a fachada?Encerra em 20/12/2026 às 20h',
    ])
    expect(card.getByRole('link', { name: 'Votar' })).toHaveAttribute('href', '/polls')
  })

  it('shows the team how many voted, and nothing while no poll is open', async () => {
    signIn()
    teamApi({ 'GET /building/polls': [poll({ mine: [] })] })
    const first = renderAt('/')
    const card = within((await screen.findByRole('heading', { name: 'Enquete aberta' })).closest('section')!)
    expect(card.getByText('Encerra em 20/12/2026 às 20h · Unidades que votaram: 3 de 12')).toBeInTheDocument()
    expect(card.getByRole('link', { name: 'Ver enquetes' })).toHaveAttribute('href', '/polls')
    first.unmount()

    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /my/units': [], 'GET /building/polls': [poll({ isOpen: false, closedAt: '2026-12-05T15:00:00Z' })] })
    renderAt('/')
    await screen.findByText('Você não está vinculado a uma unidade deste condomínio.')
    expect(screen.queryByRole('heading', { name: /Enquetes? abertas?/ })).not.toBeInTheDocument()
  })
})

describe('response commitment on the home screen', () => {
  it('shows the percent of the month and what is late, to a resident too', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /my/units': [], 'GET /tickets/summary': summary })
    renderAt('/')

    expect(await screen.findByText('50%')).toBeInTheDocument()
    expect(screen.getByText('2 de 4 chamados respondidos em até 4 horas úteis.')).toBeInTheDocument()
    expect(screen.getByText('1 atrasado sem resposta.')).toBeInTheDocument()
    expect(screen.getByText('1 aguardando, ainda no prazo.')).toBeInTheDocument()
  })

  it('shows a dash while no request has been judged', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Resident'), 'GET /my/units': [],
      'GET /tickets/summary': { ...summary, opened: 0, onTime: 0, late: 0, running: 0, overdue: 0, onTimePercent: null },
    })
    renderAt('/')

    expect(await screen.findByText('Nenhum chamado chegou ao prazo neste mês ainda.')).toBeInTheDocument()
    expect(screen.queryByText(/atrasado sem resposta/)).not.toBeInTheDocument()
  })
})
