import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Ticket } from '../../api/types'
import { choose, fakeApi, me, renderAt, signIn } from '../../test/server'

const hour = 3_600_000

const iso = (offset: number) => new Date(Date.now() + offset).toISOString()

function ticket(overrides: Partial<Ticket> = {}): Ticket {
  return {
    id: 't1', number: 41, subject: 'Vazamento na garagem', category: 'Maintenance', status: 'Open', openedByUserId: 'u2',
    openedAt: iso(-hour), responseDueAt: iso(3 * hour), firstResponseAt: null, resolvedAt: null, responseState: 'Running', urgent: false, alertedAt: null, ...overrides,
  }
}

const members = [{ userId: 'u2', name: 'Marina Dias', email: 'marina@predio.com', role: 'Resident', phone: null }]

const units = [{ id: 'un1', part: '', block: '', number: '101', residents: [{ userId: 'u2', kind: 'Tenant' }] }]

const firstMessage = { id: 'm1', fromTeam: false, mine: false, body: 'Tem água pingando na vaga 12.', at: iso(-hour) }

const four = [
  ticket(),
  ticket({ id: 't2', number: 42, subject: 'Portão', responseState: 'Overdue', responseDueAt: iso(-26 * hour) }),
  ticket({ id: 't3', number: 43, subject: 'Boleto', category: 'Billing', status: 'Answered', responseState: 'OnTime', firstResponseAt: iso(-hour) }),
  ticket({ id: 't4', number: 44, subject: 'Ata', category: 'Documents', status: 'Resolved', responseState: 'Late' }),
]

/** A wide screen, where the list and the request open sit side by side. */
function wideScreen() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: /min-width:\s*1024px/.test(query), media: query, onchange: null,
    addListener: () => {}, removeListener: () => {}, addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false,
  }))
}

afterEach(() => vi.unstubAllGlobals())

describe('requests', () => {
  it('the team sees the unit of each request, how long ago it came and, while unanswered, a tag that turns red when late', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Staff'), 'GET /members': members, 'GET /units': units, 'GET /tickets': four })
    renderAt('/tickets')

    expect(await screen.findByRole('heading', { name: 'Chamados' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Novo chamado' })).toBeInTheDocument()
    const row = (await screen.findByText('Vazamento na garagem')).closest('a')!
    expect(row).toHaveAttribute('href', '/tickets/t1')
    await waitFor(() => expect(row).toHaveTextContent('101 · Manutenção'))
    expect(row).not.toHaveTextContent('Aguardando a equipe')
    expect(screen.getByText('Respondido · 101 · Taxas e cobranças')).toBeInTheDocument()
    expect(row).not.toHaveTextContent('Marina Dias')
    expect(within(row).getByText('há 1 hora')).toBeInTheDocument()
    expect(within(row).getByText('sem resposta')).toBeInTheDocument()
    expect(within(screen.getByText('Portão').closest('a')!).getByText('atrasado')).toBeInTheDocument()
    expect(screen.getAllByText(/^(sem resposta|atrasado)$/)).toHaveLength(2)
    expect(screen.getByText(/Taxas e cobranças/)).toBeInTheDocument()
    expect(screen.getByText('4 chamados')).toBeInTheDocument()
  })

  it('a resident sees the own requests without asking for the lists of people and units', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Resident'), 'GET /tickets': [ticket({ openedByUserId: 'u1' })] })
    renderAt('/tickets')

    expect(await screen.findByRole('heading', { name: 'Meus chamados' })).toBeInTheDocument()
    expect(await screen.findByText('Vazamento na garagem')).toBeInTheDocument()
    expect(screen.getByRole('searchbox', { name: 'Buscar por assunto ou protocolo' })).toBeInTheDocument()
    const paths = calls.map((c) => c.path)
    expect(paths).not.toContain('/members')
    expect(paths).not.toContain('/units')
  })

  it('counts the requests of each status and filters by it without asking the server again', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Resident'), 'GET /tickets': four })
    const user = userEvent.setup()
    renderAt('/tickets')

    await screen.findByText('Vazamento na garagem')
    expect(screen.getByRole('button', { name: 'Todos' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Abertos 2' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Em andamento 1' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Encerrados' }))

    expect(screen.getByRole('button', { name: 'Encerrados' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('Ata')).toBeInTheDocument()
    expect(screen.queryByText('Vazamento na garagem')).not.toBeInTheDocument()
    expect(screen.getByText('1 chamado')).toBeInTheDocument()
    expect(calls.some((c) => c.path === '/tickets?status=Resolved')).toBe(false)
  })

  it('says when no request has the status picked', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /tickets': [ticket()] })
    renderAt('/tickets?status=Resolved')

    expect(await screen.findByText('Nenhum chamado nessa situação.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Encerrados' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('keeps the status picked in the address, so a link or a reload opens the same list', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /tickets': four })
    const user = userEvent.setup()
    renderAt('/tickets?status=Answered')

    expect(await screen.findByText('Boleto')).toBeInTheDocument()
    expect(screen.queryByText('Portão')).not.toBeInTheDocument()
    expect(screen.getByText('Boleto').closest('a')).toHaveAttribute('href', '/tickets/t3?status=Answered')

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

  it('searches by subject, protocol, category and the person who opened it, ignoring accents', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Staff'), 'GET /members': members, 'GET /units': units, 'GET /tickets': four })
    const user = userEvent.setup()
    renderAt('/tickets')

    const search = await screen.findByRole('searchbox', { name: 'Buscar por assunto, unidade ou pessoa' })
    await screen.findByText('Vazamento na garagem')
    await user.type(search, 'portao')
    expect(screen.getByText('Portão')).toBeInTheDocument()
    expect(screen.queryByText('Vazamento na garagem')).not.toBeInTheDocument()

    await user.clear(search)
    await user.type(search, '43')
    expect(screen.getByText('Boleto')).toBeInTheDocument()
    expect(screen.getByText('1 chamado')).toBeInTheDocument()

    await user.clear(search)
    await user.type(search, 'nada disso')
    expect(screen.getByText('Nenhum chamado combina com a busca.')).toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: 'Limpar a busca' }).at(-1)!)
    expect(screen.getByText('4 chamados')).toBeInTheDocument()
  })

  it('shows the shape of the list while it loads, and a way to try again when it fails', async () => {
    signIn()
    let fail = true
    fakeApi({
      'GET /me': me('Resident'),
      'GET /tickets': () => (fail ? { status: 500, body: { title: 'O servidor não respondeu.', error_code: 'x' } } : { body: [ticket()] }),
    })
    const user = userEvent.setup()
    renderAt('/tickets')

    expect(await screen.findByRole('status', { name: 'Carregando os chamados…' })).toBeInTheDocument()
    expect(await screen.findByRole('alert')).toHaveTextContent('O servidor não respondeu.')
    fail = false
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText('Vazamento na garagem')).toBeInTheDocument()
  })

  it('on a wide screen opens the first request beside the list, and the one picked from it', async () => {
    wideScreen()
    signIn()
    fakeApi({
      'GET /me': me('Staff'), 'GET /members': members, 'GET /units': units, 'GET /tickets': four,
      'GET /tickets/t1': { ticket: four[0], messages: [firstMessage] },
      'GET /tickets/t3': { ticket: four[2], messages: [{ ...firstMessage, body: 'O boleto veio em dobro.' }] },
    })
    const user = userEvent.setup()
    renderAt('/tickets')

    expect(await screen.findByRole('heading', { level: 1, name: 'Chamados' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { level: 2, name: 'Vazamento na garagem' })).toBeInTheDocument()
    expect(screen.getByText('Tem água pingando na vaga 12.')).toBeInTheDocument()
    expect(screen.getByText('Vazamento na garagem', { selector: 'b' }).closest('a')).toHaveAttribute('aria-current', 'page')

    await user.click(screen.getByText('Boleto', { selector: 'b' }))
    expect(await screen.findByText('O boleto veio em dobro.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Boleto' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Chamados' })).toBeInTheDocument()
    expect(screen.getByText('Boleto', { selector: 'b' }).closest('a')).toHaveAttribute('aria-current', 'page')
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
    await user.click(screen.getByRole('button', { name: 'Novo chamado' }))
    await user.click(screen.getByRole('button', { name: 'Enviar chamado' }))
    expect(await screen.findByText('Informe o assunto.')).toBeInTheDocument()
    expect(screen.getByText('Escreva a mensagem.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'POST')).toBe(false)

    await user.type(screen.getByLabelText('Assunto'), 'Lâmpada do corredor')
    await choose(user, 'Categoria', 'Áreas comuns')
    await user.type(screen.getByLabelText('O que aconteceu'), 'Queimou ontem.')
    await user.click(screen.getByRole('button', { name: 'Enviar chamado' }))

    expect(await screen.findByRole('heading', { name: 'Lâmpada do corredor' })).toBeInTheDocument()
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ subject: 'Lâmpada do corredor', category: 'CommonAreas', body: 'Queimou ontem.' })
    expect(screen.getByText('Você', { selector: 'b' })).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Escrever para o síndico')).toBeInTheDocument()
  })
})

describe('one request', () => {
  it('shows the protocol and a menu on top, and the status, the deadline, the unit and who opened it in a box', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Staff'), 'GET /members': members, 'GET /units': units, 'GET /tickets/t1': { ticket: ticket(), messages: [firstMessage] } })
    renderAt('/tickets/t1')

    expect(await screen.findByRole('heading', { level: 1, name: 'Vazamento na garagem' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '‹ Voltar aos chamados' })).toHaveAttribute('href', '/tickets')
    expect(screen.getByText('Protocolo 41')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mais ações' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Responder' })).not.toBeInTheDocument()
    expect(screen.getByText('Aguardando a equipe', { selector: 'dd span' })).toBeInTheDocument()
    expect(screen.getByText(/^Resposta até (hoje|amanhã) às /)).toBeInTheDocument()
    expect(await screen.findByText('101', { selector: 'dd' })).toBeInTheDocument()
    expect(screen.getByText('Marina Dias', { selector: 'dd' })).toBeInTheDocument()
    expect(screen.getByText('Marina Dias', { selector: 'b' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Conversa (1)' })).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Responder para Marina')).toBeInTheDocument()
  })

  it('says a missed deadline in red words inside the status', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /tickets/t1': { ticket: ticket({ openedByUserId: 'u1', responseState: 'Overdue', responseDueAt: iso(-26 * hour) }), messages: [] } })
    renderAt('/tickets/t1')

    expect(await screen.findByText(/^Atrasado: era até /)).toBeInTheDocument()
  })

  it('the team answers and closes only after confirming', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /members': members, 'GET /units': units,
      'GET /tickets/t1': { ticket: ticket(), messages: [firstMessage] },
      'POST /tickets/t1/messages': () => ({ status: 201, body: ticket({ status: 'Answered', responseState: 'OnTime' }) }),
      'PUT /tickets/t1/resolve': () => ({ body: ticket({ status: 'Resolved' }) }),
    })
    const user = userEvent.setup()
    renderAt('/tickets/t1')

    expect(await screen.findByText('Tem água pingando na vaga 12.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Enviar' }))
    expect(await screen.findByText('Escreva a mensagem.')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Resposta'), 'Vamos olhar hoje.')
    await user.click(screen.getByRole('button', { name: 'Enviar' }))
    await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ body: 'Vamos olhar hoje.' }))
    await waitFor(() => expect(screen.getByLabelText('Resposta')).toHaveValue(''))

    await user.click(screen.getByRole('button', { name: 'Mais ações' }))
    await user.click(screen.getByRole('menuitem', { name: 'Encerrar chamado' }))
    expect(screen.getByText('Quem abriu é avisado.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'PUT')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Encerrar' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'PUT' && c.path === '/tickets/t1/resolve')).toBe(true))
  })

  it('the team marks a request as urgent and takes the urgency away, and the time of the alert is shown', async () => {
    signIn()
    let urgent = false
    const alertedAt = iso(-hour)
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /members': members, 'GET /units': units,
      'GET /tickets/t1': () => ({ body: { ticket: ticket({ urgent, alertedAt }), messages: [firstMessage] } }),
      'PUT /tickets/t1/urgent': (body) => {
        urgent = (body as { urgent: boolean }).urgent
        return { body: ticket({ urgent, alertedAt }) }
      },
    })
    const user = userEvent.setup()
    renderAt('/tickets/t1')

    expect(await screen.findByText('Tem água pingando na vaga 12.')).toBeInTheDocument()
    expect(screen.queryByText('Urgente')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Mais ações' }))
    await user.click(screen.getByRole('menuitem', { name: 'Marcar como urgente' }))

    expect(await screen.findByText('Urgente')).toBeInTheDocument()
    expect(screen.getByText(/^Equipe avisada por e-mail (hoje|ontem) às \d\d:\d\d$/)).toBeInTheDocument()
    expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ urgent: true })

    await user.click(screen.getByRole('button', { name: 'Mais ações' }))
    await user.click(screen.getByRole('menuitem', { name: 'Tirar a urgência' }))
    await waitFor(() => expect(screen.queryByText('Urgente')).not.toBeInTheDocument())
    expect(calls.filter((c) => c.method === 'PUT').map((c) => c.body)).toEqual([{ urgent: true }, { urgent: false }])
  })

  it('a resident cannot mark a request as urgent', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /tickets/t1': { ticket: ticket({ openedByUserId: 'u1', urgent: true }), messages: [{ ...firstMessage, mine: true }] } })
    const user = userEvent.setup()
    renderAt('/tickets/t1')

    expect(await screen.findByText('Urgente')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Mais ações' }))
    expect(screen.queryByRole('menuitem', { name: /urgen/ })).not.toBeInTheDocument()
  })

  it('going back from the confirmation closes nothing', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Resident'), 'GET /tickets/t1': { ticket: ticket({ openedByUserId: 'u1' }), messages: [{ ...firstMessage, mine: true }] } })
    const user = userEvent.setup()
    renderAt('/tickets/t1')

    await user.click(await screen.findByRole('button', { name: 'Mais ações' }))
    await user.click(screen.getByRole('menuitem', { name: 'Encerrar chamado' }))
    expect(screen.getByText('Uma nova mensagem reabre o chamado.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(screen.queryByText('Uma nova mensagem reabre o chamado.')).not.toBeInTheDocument()
    expect(calls.some((c) => c.method === 'PUT')).toBe(false)
  })

  it('a resolved request offers no way to close it and warns that a message reopens it', async () => {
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
    expect(screen.getByText('Equipe do síndico', { selector: 'b' })).toBeInTheDocument()
    expect(screen.getByLabelText('Nova mensagem')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Escrever para o síndico')).toBeInTheDocument()
    expect(screen.getByText('Enviar uma mensagem reabre o chamado.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Mais ações' })).not.toBeInTheDocument()
    expect(screen.getByText('Encerrado há 1 hora')).toBeInTheDocument()
    expect(screen.getByText('Você', { selector: 'dd' })).toBeInTheDocument()
  })

  it('a request of someone else shows the server message, a way to try again and a way back', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /tickets/zz': () => ({ status: 404, body: { title: 'Chamado não encontrado.', error_code: 'tickets.not_found' } }) })
    renderAt('/tickets/zz')

    expect(await screen.findByRole('alert')).toHaveTextContent('Chamado não encontrado.')
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Voltar aos chamados' })).toHaveAttribute('href', '/tickets')
  })

  it('a refused answer keeps the text', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Staff'), 'GET /members': members, 'GET /units': units, 'GET /tickets/t1': { ticket: ticket(), messages: [firstMessage] },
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
      'GET /me': me('Manager'), 'GET /members': members, 'GET /units': units,
      'GET /tickets/t1': { ticket: ticket(), messages: [firstMessage], attachments: [{ id: 'a1', fileName: 'foto.png', contentType: 'image/png', size: 10, at: new Date().toISOString() }] },
    })
    renderAt('/tickets/t1')

    expect(await screen.findByRole('heading', { name: 'Arquivos do chamado' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'foto.png' })).toBeInTheDocument()
  })
})
