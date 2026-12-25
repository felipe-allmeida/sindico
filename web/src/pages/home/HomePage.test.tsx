import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, beforeEach, vi } from 'vitest'
import type { ConversationSummary, Notice, Obligation, Obligations, Poll, Reservation, Statement, Survey, Ticket, TicketOverview } from '../../api/types'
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

function poll(overrides: Partial<Poll> = {}): Poll {
  return {
    id: 'p1', question: 'Reformar o jardim este ano?', explanation: '', counting: 'Unit', ownersOnly: false, openedAt: '2026-12-10T12:00:00Z',
    lastDay: '2026-12-20', endsAt: '2026-12-20T23:00:00Z', isOpen: true, closedAt: null, options: [{ id: 'yes', text: 'Sim' }, { id: 'no', text: 'Não' }],
    voted: 3, voters: 12, result: null, mine: [{ voterId: 'unit-101', voted: false, optionId: null }], ...overrides,
  }
}

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:photo')
})

const summary = { month: '2026-12', targetHours: 4, opened: 5, onTime: 2, late: 1, running: 1, overdue: 1, onTimePercent: 50, previous: { from: before, to: before, opened: 3, onTime: 3, late: 0, running: 0, overdue: 0, onTimePercent: 100 } }

const overview: TicketOverview = {
  days: 90, stalledDays: 7, stalled: 1, opened: 12, resolved: 9, averageResolutionHours: 30,
  oldest: [{ id: 't9', number: 90, subject: 'Infiltração no salão', status: 'Answered', openedAt: hoursAgo(24 * 12) }],
  byCategory: [{ category: 'Maintenance', count: 8 }, { category: 'Neighbors', count: 4 }],
}

const chat: ConversationSummary = {
  days: 30, people: 14, messages: 80, asks: 22, answered: 18, noAnswer: 1, requestsOpened: 3,
  answeredByTopic: [{ topic: 'BuildingQuestion', count: 9 }, { topic: 'Booking', count: 6 }, { topic: 'DocumentsAndNotices', count: 3 }, { topic: 'Other', count: 0 }],
  unanswered: [{ userId: 'u7', text: 'Pode ter churrasco no domingo?', at: hoursAgo(5) }],
  previous: { from: before, to: before, people: 9, messages: 40, asks: 8, answered: 6, noAnswer: 1, requestsOpened: 1 },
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
    'GET /tickets/overview': overview,
    'GET /conversations/summary': chat,
    'GET /building/reservations': [reservation(), reservation({ id: 'r2', status: 'Confirmed', areaName: 'Churrasqueira', shift: 'Tarde' })],
    'GET /building/obligations': obligations([obligation(), obligation({ id: 'o2', title: 'Seguro do prédio', state: 'Ok', dueDate: shift(200) })], { overdue: 1, dueSoon: 0 }),
    'GET /service/contract': contractTerms({ custom: [{ id: 'c1', text: 'Reunião mensal com o conselho', kept: false }] }),
    'GET /dashboard': { units: 4, unitsWithoutResident: 1, residents: 3 },
    'GET /finance/statement': statement(),
    'GET /finance/panel': { lastImportAt: null, accounts: [{ account: '', balanceCents: 4_130_000, balanceOn: today, reserveFundCents: null, eventsFundCents: null, delinquencyCents: 120_000 }] },
    ...extra,
  })
}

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
    expect(rows[0]).toHaveTextContent('Urgente · Respondido')
    expect(rows[0]).toHaveAccessibleName('Cheiro de gás no hall, Urgente · Respondido')
    expect(rows[1]).toHaveTextContent('Vazamento na garagem')
    expect(within(list).queryByText('Elevador parado')).not.toBeInTheDocument()
    expect(screen.getByText('1 urgente', { exact: false })).toBeInTheDocument()
  })

  it('shows five things to resolve on a phone, the late first, and each one opens the screen where it is handled', async () => {
    signIn()
    teamApi()
    const user = userEvent.setup()
    renderAt('/')

    expect(await screen.findByRole('heading', { level: 1, name: 'Início' })).toBeInTheDocument()
    const list = await screen.findByRole('list', { name: 'Para resolver' })
    expect(await screen.findByText('8 itens')).toBeInTheDocument()
    expect(screen.getByText('8 itens para resolver')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver lista' })).toHaveAttribute('href', '#to-resolve')
    const rows = within(list).getAllByRole('link')
    // Red first: the late request, the overdue obligation and the commitment not kept.
    expect(rows[0]).toHaveTextContent('Vazamento na garagem')
    expect(rows[0]).toHaveAttribute('href', '/tickets/t1')
    expect(rows[1]).toHaveAttribute('href', '/commitments?tab=deadlines')
    expect(rows[2]).toHaveTextContent('Reunião mensal com o conselho')
    expect(rows).toHaveLength(5)

    await user.click(screen.getByRole('button', { name: 'Ver todos os 8' }))
    const all = within(list).getAllByRole('link')
    expect(all.map((row) => row.getAttribute('href'))).toEqual(['/tickets/t1', '/commitments?tab=deadlines', '/commitments?tab=contract', '/tickets/t2', '/tickets/t9', '/reservations', '/info', '/units'])
    // The line says what is expected of the person, and nothing names who asked for the booking.
    expect(all[5]).toHaveTextContent('Salão de festas')
    expect(all[5]).toHaveTextContent('Para aprovar')
    expect(all[6]).toHaveTextContent('1 pergunta sem resposta')
    expect(all[6]).toHaveTextContent('No WhatsApp')
    expect(all[7]).toHaveTextContent('1 unidade sem ninguém vinculado')
    expect(within(list).queryByText('Churrasqueira', { exact: false })).not.toBeInTheDocument()
    expect(within(list).queryByText('Pode ter churrasco no domingo?')).not.toBeInTheDocument()
  })

  it('turns the first steps of a building into things to resolve, each opening its own screen', async () => {
    signIn()
    teamApi({ 'GET /building/profile': { hasElevator: false, hasPipedGas: false, hasGenerator: false, hasPool: false, hasOwnStaff: false, onboarded: false }, 'GET /dashboard': { units: 0, unitsWithoutResident: 0, residents: 0 } })
    const user = userEvent.setup()
    renderAt('/')

    await user.click(await screen.findByRole('button', { name: /Ver todos/ }))
    const list = screen.getByRole('list', { name: 'Para resolver' })
    expect(within(list).getByRole('link', { name: /Conte o que o prédio tem/ })).toHaveAttribute('href', '/obligations/catalog')
    expect(within(list).getByRole('link', { name: /Comece pelas unidades/ })).toHaveAttribute('href', '/units')
    expect(screen.queryByRole('heading', { name: 'Primeiro passo: o que o prédio tem?' })).not.toBeInTheDocument()
  })

  it('does not show the bookings waiting for a decision to who does not decide them', async () => {
    signIn()
    teamApi({ 'GET /me': { ...me('Staff'), permissions: ['tickets:open', 'tickets:handle', 'building:read'] } })
    renderAt('/')

    const list = await screen.findByRole('list', { name: 'Para resolver' })
    await within(list).findByText('Vazamento na garagem')
    expect(within(list).queryByText('Salão de festas', { exact: false })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Saldo atual/ })).not.toBeInTheDocument()
  })

  it('shows the four numbers of the period in order, each opening its screen, compared with the period before', async () => {
    signIn()
    const calls = teamApi()
    renderAt('/')

    const assistant = await screen.findByRole('link', { name: /Respondidos pela assistente/ })
    await waitFor(() => expect(assistant).toHaveTextContent('18 de 22'))
    expect(assistant).toHaveTextContent('82% sem a equipe, antes 75%')
    const received = screen.getByRole('link', { name: /Chamados recebidos/ })
    await waitFor(() => expect(received).toHaveTextContent('3 no período anterior'))
    expect(received).toHaveTextContent('5')
    expect(await screen.findByRole('link', { name: /Saldo atual/ })).toHaveTextContent('R$ 41,3 mil')
    expect(screen.getByRole('link', { name: /Inadimplência/ })).toHaveTextContent('no último extrato')
    const tiles = screen.getAllByRole('link').filter((link) => /Saldo atual|Inadimplência|Respondidos pela assistente|Chamados recebidos/.test(link.textContent ?? ''))
    expect(tiles.map((tile) => tile.getAttribute('href'))).toEqual(['/accounts/panel', '/accounts/panel', '/conversations', '/tickets'])
    // The numbers are asked for the days of the current month, which is the period the address leaves out.
    expect(calls.some((c) => c.path === `/conversations/summary?from=${month}-01&to=${today}`)).toBe(true)
    expect(calls.some((c) => c.path === `/tickets/summary?from=${month}-01&to=${today}`)).toBe(true)
    expect(calls.some((c) => c.path === `/finance/statement?from=${month}-01&to=${today}`)).toBe(true)
  })

  it('counts the numbers over the period chosen, kept in the address, and names the balance by its day when the period is over', async () => {
    signIn()
    const calls = teamApi()
    const user = userEvent.setup()
    renderAt('/?period=previous')

    const [first, last] = [`${before}-01`, shift(-Number(today.slice(8)))]
    expect(await screen.findByRole('link', { name: new RegExp(`Saldo em ${last.slice(8)}/${last.slice(5, 7)}`) })).toBeInTheDocument()
    expect(calls.some((c) => c.path === `/conversations/summary?from=${first}&to=${last}`)).toBe(true)
    // What waits for the team is always of now, whatever the period.
    expect(calls.some((c) => c.path === '/conversations/summary')).toBe(true)

    await user.click(screen.getByRole('button', { name: /Período/ }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /30 dias/ }))
    await waitFor(() => expect(calls.some((c) => c.path === `/tickets/summary?from=${shift(-29)}&to=${today}`)).toBe(true))
    expect(await screen.findByRole('link', { name: /Saldo atual/ })).toBeInTheDocument()
  })

  it('lays the blocks in order: cash and assistant, open requests, what waits and the next days, the summary of the month', async () => {
    signIn()
    teamApi()
    renderAt('/')

    await screen.findByRole('figure', { name: 'Chamados esperando solução no fim de cada semana' })
    await screen.findByRole('list', { name: /^Resumo de / })
    await screen.findByRole('figure', { name: 'Pedidos à assistente por como terminaram' })
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent))
      .toEqual(['Caixa do prédio', 'O que a assistente resolveu', 'Chamados em aberto', 'Para resolver', 'Próximos dias', expect.stringMatching(/^Resumo de /)])
    expect(screen.getByRole('link', { name: 'Ver chamados' })).toHaveAttribute('href', '/tickets')
    expect(screen.getByRole('link', { name: 'Abrir contas' })).toHaveAttribute('href', '/accounts')
    expect(screen.getByRole('link', { name: 'Ver conversas' })).toHaveAttribute('href', '/conversations')
    // The card names the chart, so nothing opens under it; the numbers are in a table for screen readers.
    expect(screen.queryByText('Ver os números')).not.toBeInTheDocument()
    const cash = await screen.findByRole('figure', { name: 'Saldo das contas ao longo do período, em reais' })
    expect(within(cash).getAllByRole('cell', { name: 'R$ 41,3 mil' })).not.toHaveLength(0)
    expect(screen.getByText('Entrou').nextSibling).toHaveTextContent('R$ 50 mil')
  })

  it('tells what became of each ask to the assistant, by subject, with the same count as the number at the top', async () => {
    signIn()
    teamApi()
    renderAt('/')

    const table = await screen.findByRole('table', { name: 'O que a assistente respondeu sozinha e o que não respondeu' })
    expect(within(table).getAllByRole('row').map((row) => row.textContent)).toEqual([
      'Respondeu sozinha18', 'Dúvidas do prédio9', 'Reservas6', 'Documentos e avisos3', 'Não respondeu4', 'Virou chamado3', 'Sem resposta1',
    ])
    const figure = screen.getByRole('figure', { name: 'Pedidos à assistente por como terminaram' })
    expect(within(figure).getByText('82%')).toBeInTheDocument()
    // The ring leaves out nothing that the table tells: its own table, for screen readers, has the five parts.
    expect(within(within(figure).getByRole('table')).getAllByRole('row')).toHaveLength(6)
  })

  it('says in a sentence that nobody asked the assistant, without a chart, and names what it answered before the subject was kept', async () => {
    signIn()
    teamApi({ 'GET /conversations/summary': { ...chat, asks: 0, answered: 0, noAnswer: 0, requestsOpened: 0, answeredByTopic: chat.answeredByTopic!.map((topic) => ({ ...topic, count: 0 })), previous: null } })
    const first = renderAt('/')
    expect(await screen.findByText('Ninguém pediu nada à assistente neste período.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Respondidos pela assistente/ })).toHaveTextContent('Nenhum pedido ainda')
    expect(screen.queryByRole('figure', { name: 'Pedidos à assistente por como terminaram' })).not.toBeInTheDocument()
    first.unmount()

    signIn()
    teamApi({ 'GET /conversations/summary': { ...chat, answeredByTopic: [{ topic: 'BuildingQuestion', count: 9 }, { topic: 'Booking', count: 6 }, { topic: 'DocumentsAndNotices', count: 0 }, { topic: 'Other', count: 3 }] } })
    renderAt('/')
    const table = await screen.findByRole('table', { name: 'O que a assistente respondeu sozinha e o que não respondeu' })
    expect(within(table).getByRole('row', { name: 'Outros 3' })).toBeInTheDocument()
    expect(within(table).queryByRole('row', { name: /Documentos e avisos/ })).toBeInTheDocument()
  })

  it('lists what has a date ahead, the nearest first, without what already waits for the team', async () => {
    signIn()
    teamApi({ 'GET /building/polls': [poll({ lastDay: shift(2), mine: [] })] })
    renderAt('/')

    const list = await screen.findByRole('list', { name: 'Próximos dias' })
    await within(list).findByText('Churrasqueira reservada')
    expect(within(list).getAllByRole('link').map((row) => row.getAttribute('href'))).toEqual(['/polls', '/reservations', '/commitments?tab=deadlines'])
    expect(within(list).getByText('Encerra a enquete: Reformar o jardim este ano?')).toBeInTheDocument()
    expect(within(list).getByText('Unidades que votaram: 3 de 12')).toBeInTheDocument()
    // The booking still to approve and the overdue deadline are among what is to resolve.
    expect(within(list).queryByText('Salão de festas', { exact: false })).not.toBeInTheDocument()
    expect(within(list).queryByText('Laudo do elevador')).not.toBeInTheDocument()
  })

  it('answers the questions of the month from the numbers, in the same order', async () => {
    signIn()
    teamApi()
    renderAt('/')

    const lines = await screen.findByRole('list', { name: /^Resumo de / })
    await within(lines).findByText('A assistente está dando conta?')
    await within(lines).findByText('Como está o caixa?')
    expect(within(lines).getAllByRole('link').map((row) => row.getAttribute('href')))
      .toEqual(['/accounts/panel', '/accounts/panel', '/conversations', '/commitments?tab=contract', '/tickets'])
    expect(within(lines).getByText('Sim, 18 de 22 pedidos sem a equipe.')).toBeInTheDocument()
    expect(within(lines).getByText('2 de 4 respostas no prazo.')).toBeInTheDocument()
    expect(within(lines).getByText('Manutenção, com 8 dos 12 chamados.')).toBeInTheDocument()
    expect(within(lines).getByText(/^R\$ 1\.200,00\.$/)).toBeInTheDocument()
  })

  it('leaves the accounts out when they are switched off, without asking for them', async () => {
    features.accounts = false
    signIn()
    const calls = teamApi()
    renderAt('/')

    expect(await screen.findByRole('link', { name: /Chamados recebidos/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Saldo atual/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Caixa do prédio' })).not.toBeInTheDocument()
    expect(calls.some((c) => c.path.startsWith('/finance'))).toBe(false)
  })

  it('says when nothing waits for the team', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Staff'), 'GET /tickets': [], 'GET /building/obligations': obligations([], { open: 0, overdue: 0, dueSoon: 0 }) })
    renderAt('/')

    expect(await screen.findByText('Nada está esperando pela equipe agora.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Ver lista' })).not.toBeInTheDocument()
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

  it('shows nothing while no poll is open', async () => {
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
