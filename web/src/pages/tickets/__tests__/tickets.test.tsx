import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { Ticket } from '../../../api/types'
import { fakeApi, me, renderAt, signIn } from '../../../test/server'

const hour = 3_600_000
const iso = (offset: number) => new Date(Date.now() + offset).toISOString()

function ticket(overrides: Partial<Ticket> = {}): Ticket {
  return {
    id: 't1', number: 41, subject: 'Vazamento na garagem', category: 'Maintenance', status: 'Open', openedByUserId: 'u2',
    openedAt: iso(-hour), responseDueAt: iso(3 * hour), firstResponseAt: null, resolvedAt: null, responseState: 'Running', ...overrides,
  }
}

const summary = { month: '2026-12', targetHours: 4, opened: 5, onTime: 2, late: 1, running: 1, overdue: 1, onTimePercent: 50 }
const members = [{ userId: 'u2', name: 'Marina Dias', email: 'marina@predio.com', role: 'Resident', phone: null }]
const units = [{ id: 'un1', part: '', block: '', number: '101', residents: [{ userId: 'u2', kind: 'Tenant' }] }]
const firstMessage = { id: 'm1', fromTeam: false, mine: false, body: 'Tem água pingando na vaga 12.', at: iso(-hour) }

describe('response commitment on the home screen', () => {
  it('shows the percent of the month and what is late, to a resident too', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /my/units': [], 'GET /tickets/summary': summary })
    renderAt('/')

    expect(await screen.findByText('50%')).toBeInTheDocument()
    expect(screen.getByText('2 de 4 chamados respondidos em até 4 horas úteis.')).toBeInTheDocument()
    expect(screen.getByText('1 atrasado sem resposta.')).toBeInTheDocument()
    expect(screen.getByText('1 aguardando, ainda no prazo.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Meus chamados' })).toHaveAttribute('href', '/tickets')
  })

  it('shows a dash while no request has been judged', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Resident'), 'GET /my/units': [],
      'GET /tickets/summary': { ...summary, opened: 0, onTime: 0, late: 0, running: 0, overdue: 0, onTimePercent: null },
    })
    renderAt('/')

    expect(await screen.findByText('—')).toBeInTheDocument()
    expect(screen.getByText('Nenhum chamado chegou ao prazo neste mês ainda.')).toBeInTheDocument()
    expect(screen.queryByText(/sem resposta/)).not.toBeInTheDocument()
  })
})

describe('requests', () => {
  it('the team sees who opened each request, the unit and the deadline in words', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Staff'), 'GET /members': members, 'GET /units': units,
      'GET /tickets': [
        ticket(),
        ticket({ id: 't2', subject: 'Portão', responseState: 'Overdue', responseDueAt: iso(-26 * hour) }),
        ticket({ id: 't3', subject: 'Boleto', category: 'Billing', status: 'Answered', responseState: 'OnTime', firstResponseAt: iso(-hour) }),
        ticket({ id: 't4', subject: 'Ata', category: 'Documents', status: 'Resolved', responseState: 'Late' }),
      ],
    })
    renderAt('/tickets')

    expect(await screen.findByRole('heading', { name: 'Chamados' })).toBeInTheDocument()
    const row = (await screen.findByText('Vazamento na garagem')).closest('a')!
    expect(row).toHaveAttribute('href', '/tickets/t1')
    expect(await within(row).findByText('Marina Dias · 101')).toBeInTheDocument()
    expect(within(row).getByText('Manutenção')).toBeInTheDocument()
    expect(within(row).getByText(/^Resposta até (hoje|amanhã) às \d\d:\d\d$/)).toBeInTheDocument()
    expect(screen.getByText(/^Atrasado: era até /)).toBeInTheDocument()
    expect(screen.getByText('Respondido no prazo')).toBeInTheDocument()
    expect(screen.getByText('Respondido com atraso')).toBeInTheDocument()
    expect(screen.getByText('Taxas e cobranças')).toBeInTheDocument()
  })

  it('a resident sees the own requests without asking for the lists of people and units', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Resident'), 'GET /tickets': [ticket({ openedByUserId: 'u1' })] })
    renderAt('/tickets')

    expect(await screen.findByRole('heading', { name: 'Meus chamados' })).toBeInTheDocument()
    expect(await screen.findByText('Vazamento na garagem')).toBeInTheDocument()
    expect(calls.map((c) => c.path).sort()).toEqual(['/me', '/tickets'])
  })

  it('filters by status and says when nothing matches', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Resident'), 'GET /tickets': [ticket()], 'GET /tickets?status=Resolved': [] })
    const user = userEvent.setup()
    renderAt('/tickets')

    await screen.findByText('Vazamento na garagem')
    expect(screen.getByRole('button', { name: 'Todos' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('button', { name: 'Resolvido' }))

    expect(await screen.findByText('Nenhum chamado nessa situação.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Resolvido' })).toHaveAttribute('aria-pressed', 'true')
    expect(calls.some((c) => c.path === '/tickets?status=Resolved')).toBe(true)
  })

  it('keeps the status picked in the address, so a link or a reload opens the same list', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Resident'), 'GET /tickets': [ticket()], 'GET /tickets?status=Resolved': [] })
    const user = userEvent.setup()
    renderAt('/tickets?status=Resolved')

    expect(await screen.findByText('Nenhum chamado nessa situação.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Resolvido' })).toHaveAttribute('aria-pressed', 'true')
    expect(calls.some((c) => c.path === '/tickets')).toBe(false)

    await user.click(screen.getByRole('button', { name: 'Todos' }))
    expect(await screen.findByText('Vazamento na garagem')).toBeInTheDocument()
  })

  it('shows every request when the address names a status that does not exist', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /tickets': [ticket()] })
    renderAt('/tickets?status=Whatever')

    expect(await screen.findByText('Vazamento na garagem')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Todos' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('opens a request and goes to it', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Resident'), 'GET /tickets': [],
      'POST /tickets': () => ({ status: 201, body: { id: 't9', responseDueAt: iso(4 * hour) } }),
      'GET /tickets/t9': { ticket: ticket({ id: 't9', subject: 'Lâmpada do corredor', openedByUserId: 'u1' }), messages: [{ ...firstMessage, mine: true, body: 'Queimou ontem.' }] },
    })
    const user = userEvent.setup()
    renderAt('/tickets')

    expect(await screen.findByText('Nenhum chamado ainda.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Abrir chamado' }))
    await user.click(screen.getByRole('button', { name: 'Enviar chamado' }))
    expect(await screen.findByText('Informe o assunto.')).toBeInTheDocument()
    expect(screen.getByText('Escreva a mensagem.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'POST')).toBe(false)

    await user.type(screen.getByLabelText('Assunto'), 'Lâmpada do corredor')
    await user.selectOptions(screen.getByLabelText('Categoria'), 'Áreas comuns')
    await user.type(screen.getByLabelText('O que aconteceu'), 'Queimou ontem.')
    await user.click(screen.getByRole('button', { name: 'Enviar chamado' }))

    expect(await screen.findByRole('heading', { name: 'Lâmpada do corredor' })).toBeInTheDocument()
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ subject: 'Lâmpada do corredor', category: 'CommonAreas', body: 'Queimou ontem.' })
    expect(screen.getByText(/^Você · /)).toBeInTheDocument()
  })

  it('the team answers and marks as resolved', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'),
      'GET /tickets/t1': { ticket: ticket(), messages: [firstMessage] },
      'POST /tickets/t1/messages': () => ({ status: 201, body: ticket({ status: 'Answered', responseState: 'OnTime' }) }),
      'PUT /tickets/t1/resolve': () => ({ body: ticket({ status: 'Resolved' }) }),
    })
    const user = userEvent.setup()
    renderAt('/tickets/t1')

    expect(await screen.findByText('Tem água pingando na vaga 12.')).toBeInTheDocument()
    expect(screen.getByText(/^Quem abriu · /)).toBeInTheDocument()
    expect(screen.getByText(/^Aberto (hoje|ontem) às /)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Enviar' }))
    expect(await screen.findByText('Escreva a mensagem.')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Resposta'), 'Vamos olhar hoje.')
    await user.click(screen.getByRole('button', { name: 'Enviar' }))
    await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ body: 'Vamos olhar hoje.' }))
    await waitFor(() => expect(screen.getByLabelText('Resposta')).toHaveValue(''))

    expect(screen.getByText('Aguardando a primeira resposta')).toBeInTheDocument()
    expect(screen.getByText('Ainda não concluído')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Concluir chamado' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'PUT' && c.path === '/tickets/t1/resolve')).toBe(true))
  })

  it('a resolved request offers no resolve button and warns that a message reopens it', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Resident'),
      'GET /tickets/t1': {
        ticket: ticket({ status: 'Resolved', openedByUserId: 'u1', responseState: 'OnTime', resolvedAt: iso(-hour) }),
        messages: [{ ...firstMessage, mine: true }, { id: 'm2', fromTeam: true, mine: false, body: 'Consertado.', at: iso(-hour) }],
      },
    })
    renderAt('/tickets/t1')

    expect(await screen.findByText('Consertado.')).toBeInTheDocument()
    expect(screen.getByText(/^Equipe do síndico · /)).toBeInTheDocument()
    expect(screen.getByLabelText('Nova mensagem')).toBeInTheDocument()
    expect(screen.getByText('Enviar uma mensagem reabre o chamado.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Concluir chamado' })).not.toBeInTheDocument()
    expect(screen.getByText(/^Concluído (hoje|ontem) às /)).toBeInTheDocument()
    expect(screen.getByText('Você', { selector: 'dd' })).toBeInTheDocument()
  })

  it('a request of someone else shows the server message and a way back', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /tickets/zz': () => ({ status: 404, body: { title: 'Chamado não encontrado.', error_code: 'tickets.not_found' } }) })
    renderAt('/tickets/zz')

    expect(await screen.findByRole('alert')).toHaveTextContent('Chamado não encontrado.')
    expect(screen.getByRole('link', { name: 'Voltar aos chamados' })).toHaveAttribute('href', '/tickets')
  })

  it('a refused answer keeps the text', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Staff'), 'GET /tickets/t1': { ticket: ticket(), messages: [firstMessage] },
      'POST /tickets/t1/messages': () => ({ status: 400, body: { title: 'A mensagem está longa demais.', error_code: 'tickets.body_too_long' } }),
    })
    const user = userEvent.setup()
    renderAt('/tickets/t1')

    await user.type(await screen.findByLabelText('Resposta'), 'Texto')
    await user.click(screen.getByRole('button', { name: 'Enviar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('A mensagem está longa demais.')
    expect(screen.getByLabelText('Resposta')).toHaveValue('Texto')
  })

  it('shows the files a person sent with the request', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Manager'),
      'GET /tickets/t1': { ticket: ticket(), messages: [firstMessage], attachments: [{ id: 'a1', fileName: 'foto.png', contentType: 'image/png', size: 10, at: new Date().toISOString() }] },
    })
    renderAt('/tickets/t1')

    expect(await screen.findByRole('heading', { name: 'Arquivos do chamado' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'foto.png' })).toBeInTheDocument()
  })
})

