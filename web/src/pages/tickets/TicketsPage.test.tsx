import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Ticket, TicketLine, TicketMessage } from '../../api/types'
import { forgetKeptScroll } from '../../components/features/tickets/useKeptScroll'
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

const firstMessage: TicketMessage = { id: 'm1', origin: 'Person', mine: false, authorName: 'Marina Dias', authorRole: null, body: 'Tem água pingando na vaga 12.', at: iso(-hour) }

const four = [
  ticket(),
  ticket({ id: 't2', number: 42, subject: 'Portão', responseState: 'Overdue', responseDueAt: iso(-26 * hour) }),
  ticket({ id: 't3', number: 43, subject: 'Boleto', category: 'Billing', status: 'Answered', responseState: 'OnTime', firstResponseAt: iso(-hour) }),
  ticket({ id: 't4', number: 44, subject: 'Ata', category: 'Documents', status: 'Resolved', responseState: 'Late' }),
]

/** One line of the list, as the team receives it: who opened it, the unit and the last message. */
function line(of: Ticket, overrides: Partial<TicketLine> = {}): TicketLine {
  return {
    ticket: of, openerName: 'Marina Dias', units: [{ part: '', block: 'A', number: '101' }],
    lastMessage: { fromTeam: false, mine: false, authorName: null, excerpt: 'Tem água pingando na vaga 12.', at: of.openedAt }, ...overrides,
  }
}

/**
 * The list as the server sends it: filtered by status, by the search in the subject and by urgency, counted by status
 * and cut in stretches of 20 after the protocol number given.
 */
function search(lines: () => TicketLine[], size = 20) {
  return (_: unknown, url: URL) => {
    const q = url.searchParams.get('q')?.toLowerCase() ?? ''
    const kept = lines().filter((l) => l.ticket.subject.toLowerCase().includes(q)).filter((l) => !url.searchParams.has('urgent') || l.ticket.urgent)
    const count = (status: string) => kept.filter((l) => l.ticket.status === status).length
    const status = url.searchParams.get('status')
    const shown = kept.filter((l) => !status || l.ticket.status === status)
    const after = url.searchParams.get('after')
    const from = after ? shown.findIndex((l) => String(l.ticket.number) === after) + 1 : 0
    const items = shown.slice(from, from + size)
    return {
      body: {
        total: shown.length, counts: { all: kept.length, open: count('Open'), answered: count('Answered'), resolved: count('Resolved') },
        items, next: from + size < shown.length ? items[items.length - 1]!.ticket.number : null,
      },
    }
  }
}

const fourLines = () => four.map((t) => line(t))

/** A wide screen, where the list and the request open sit side by side. */
function wideScreen() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: /min-width:\s*1024px/.test(query), media: query, onchange: null,
    addListener: () => {}, removeListener: () => {}, addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false,
  }))
}

/** The end of the list coming into view: the test says when, since jsdom lays nothing out. */
function endOfList() {
  const reached: (() => void)[] = []
  vi.stubGlobal('IntersectionObserver', class {
    constructor(private readonly callback: (entries: { isIntersecting: boolean }[]) => void) {}
    observe() { reached.push(() => this.callback([{ isIntersecting: true }])) }
    disconnect() {}
  })
  return () => act(() => reached.at(-1)!())
}

const asked = (calls: { path: string }[]) => calls.map((c) => c.path).filter((path) => path.startsWith('/tickets/search'))

afterEach(() => { vi.unstubAllGlobals(); forgetKeptScroll() })

describe('requests', () => {
  it('the team reads each request as in an inbox: who opened it, the unit, the last message, the deadline and how it stands', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Staff'), 'GET /tickets/search': search(() => [
      line(four[0]!),
      line(four[1]!, { lastMessage: { fromTeam: true, mine: false, authorName: 'Paula', excerpt: 'Técnico agendado.', at: iso(-hour) } }),
      line(ticket({ id: 't5', number: 45, subject: 'Interfone', firstResponseAt: iso(-2 * hour), responseState: 'OnTime' }), { lastMessage: { fromTeam: true, mine: true, authorName: 'Ana', excerpt: 'Já chamei a empresa.', at: iso(-hour) } }),
      line(ticket({ id: 't6', number: 46, subject: 'Cheiro de gás', urgent: true })),
    ]) })
    renderAt('/tickets')

    expect(await screen.findByRole('heading', { name: 'Chamados' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Novo chamado' })).toBeInTheDocument()
    const row = (await screen.findByText('Vazamento na garagem')).closest('a')!
    expect(row).toHaveAttribute('href', '/tickets/t1')
    expect(row).toHaveTextContent('MD')
    expect(row).toHaveTextContent('A 101 · Tem água pingando na vaga 12.')
    expect(row).toHaveTextContent(/até \d\dh\d\d|até \d\d\/\d\d/)
    expect(within(row).getByRole('img', { name: 'Sem resposta' })).toBeInTheDocument()
    // The protocol, the category and the name of the person give their place to the subject.
    expect(row).not.toHaveTextContent('Manutenção')
    expect(row).not.toHaveTextContent('41')
    expect(row).not.toHaveTextContent('Marina Dias')

    const late = screen.getByText('Portão').closest('a')!
    expect(within(late).getByRole('img', { name: 'Atrasado' })).toBeInTheDocument()
    expect(late).toHaveTextContent('A 101 · Paula: Técnico agendado.')
    expect(late).toHaveTextContent(/venceu \d\d\/\d\d/)
    expect(late).not.toHaveTextContent('Escreveu de novo depois da resposta')

    const again = screen.getByText('Interfone').closest('a')!
    expect(again).toHaveTextContent('Você: Já chamei a empresa.')
    expect(again).toHaveTextContent('Escreveu de novo depois da resposta')
    expect(within(screen.getByText('Cheiro de gás').closest('a')!).getByRole('img', { name: 'Urgente' })).toBeInTheDocument()
    expect(screen.getByText('4 chamados')).toBeInTheDocument()
  })

  it('a resident sees the own requests, with no initials, no unit and no name of who answered', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Resident'), 'GET /tickets/search': search(() => [
      line(ticket({ openedByUserId: 'u1', status: 'Answered', responseState: 'OnTime', firstResponseAt: iso(-hour) }),
        { openerName: null, units: [], lastMessage: { fromTeam: true, mine: false, authorName: null, excerpt: 'Vamos olhar hoje.', at: iso(-hour) } }),
    ]) })
    renderAt('/tickets')

    expect(await screen.findByRole('heading', { name: 'Meus chamados' })).toBeInTheDocument()
    const row = (await screen.findByText('Vazamento na garagem')).closest('a')!
    expect(row).toHaveTextContent(/^Vazamento na garagemEquipe: Vamos olhar hoje\./)
    expect(within(row).getByRole('img', { name: 'Respondido' })).toBeInTheDocument()
    expect(screen.getByRole('searchbox', { name: 'Buscar por assunto ou protocolo' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Todos' })).toHaveAttribute('aria-pressed', 'true')
    const paths = calls.map((c) => c.path)
    expect(paths).not.toContain('/members')
    expect(paths).not.toContain('/units')
    expect(asked(calls)).toEqual(['/tickets/search'])
  })

  it('opens in the open requests for the team, and the request that waits says "waiting" to who opened it', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Staff'), 'GET /tickets/search': search(fourLines) })
    renderAt('/tickets')

    expect(await screen.findByText('Vazamento na garagem')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Abertos 2' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Em andamento 1' })).toBeInTheDocument()
    expect(screen.queryByText('Boleto')).not.toBeInTheDocument()
    expect(screen.getByText('2 chamados')).toBeInTheDocument()
    expect(asked(calls)).toEqual(['/tickets/search?status=Open'])
    // The status the screen chose by itself is not written in the address of a request.
    expect(screen.getByText('Portão').closest('a')).toHaveAttribute('href', '/tickets/t2')
  })

  it('with no open request the team sees every request instead of an empty list', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Staff'), 'GET /tickets/search': search(() => [line(four[2]!), line(four[3]!)]) })
    renderAt('/tickets')

    expect(await screen.findByText('Boleto')).toBeInTheDocument()
    expect(screen.getByText('Ata')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Todos' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Abertos 0' })).toBeInTheDocument()
    expect(asked(calls)).toEqual(['/tickets/search?status=Open', '/tickets/search'])
  })

  it('asks the server for the status picked, keeps it in the address and counts each status', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Resident'), 'GET /tickets/search': search(fourLines) })
    const user = userEvent.setup()
    renderAt('/tickets?status=Answered')

    expect(await screen.findByText('Boleto')).toBeInTheDocument()
    expect(screen.queryByText('Portão')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Em andamento 1' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('Boleto').closest('a')).toHaveAttribute('href', '/tickets/t3?status=Answered')

    await user.click(screen.getByRole('button', { name: 'Encerrados' }))
    expect(await screen.findByText('Ata')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText('Boleto')).not.toBeInTheDocument())
    expect(screen.getByText('1 chamado')).toBeInTheDocument()
    expect(screen.getByText('Ata').closest('a')).toHaveAttribute('href', '/tickets/t4?status=Resolved')

    await user.click(screen.getByRole('button', { name: 'Todos' }))
    expect(await screen.findByText('Vazamento na garagem')).toBeInTheDocument()
    expect(screen.getByText('Ata').closest('a')).toHaveAttribute('href', '/tickets/t4?status=all')
    expect(asked(calls)).toEqual(['/tickets/search?status=Answered', '/tickets/search?status=Resolved', '/tickets/search'])
  })

  it('says when no request has the status picked, and ignores a status that does not exist', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /tickets/search': search(() => [line(ticket())]) })
    const first = renderAt('/tickets?status=Resolved')

    expect(await screen.findByText('Nenhum chamado nessa situação.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Encerrados' })).toHaveAttribute('aria-pressed', 'true')
    first.unmount()

    renderAt('/tickets?status=Whatever')
    expect(await screen.findByText('Vazamento na garagem')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Todos' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('the search is made by the server, once the person stops typing, and an empty result offers to clear it', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Staff'), 'GET /tickets/search': search(fourLines) })
    const user = userEvent.setup()
    renderAt('/tickets?status=all')

    const field = await screen.findByRole('searchbox', { name: 'Buscar por assunto, unidade ou pessoa' })
    await screen.findByText('Vazamento na garagem')
    await user.type(field, 'port')
    expect(await screen.findByText('1 chamado')).toBeInTheDocument()
    expect(screen.getByText('Portão')).toBeInTheDocument()
    expect(screen.queryByText('Vazamento na garagem')).not.toBeInTheDocument()
    expect(screen.getByText('Portão').closest('a')).toHaveAttribute('href', '/tickets/t2?status=all&q=port')
    // One request for the whole word, not one for each letter.
    expect(asked(calls)).toEqual(['/tickets/search', '/tickets/search?q=port'])

    await user.clear(field)
    await user.type(field, 'nada disso')
    expect(await screen.findByText('Nenhum chamado combina com a busca.')).toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: 'Limpar a busca' }).at(-1)!)
    expect(await screen.findByText('4 chamados')).toBeInTheDocument()
  })

  it('the filters of the menu take effect at once, are counted on the button and become tags that one touch takes away', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Staff'), 'GET /tickets/search': search(() => [line(four[0]!), line(ticket({ id: 't6', number: 46, subject: 'Cheiro de gás', urgent: true }))]) })
    const user = userEvent.setup()
    renderAt('/tickets')

    await screen.findByText('Vazamento na garagem')
    await user.click(screen.getByRole('button', { name: 'Filtros' }))
    await user.click(screen.getByRole('menuitemcheckbox', { name: 'Urgentes' }))

    await waitFor(() => expect(screen.queryByText('Vazamento na garagem')).not.toBeInTheDocument())
    expect(screen.getByText('Cheiro de gás').closest('a')).toHaveAttribute('href', '/tickets/t6?urgent=1')
    // The menu stays open over the list, which is hidden from a screen reader meanwhile.
    expect(screen.getByRole('button', { name: 'Abertos 1', hidden: true })).toBeInTheDocument()
    // The menu stays open, to turn another filter on.
    expect(screen.getByRole('menuitemcheckbox', { name: 'Urgentes' })).toHaveAttribute('aria-checked', 'true')
    await user.click(screen.getByRole('menuitem', { name: 'Categoria' }))
    await user.click(await screen.findByRole('menuitemcheckbox', { name: 'Manutenção' }))
    await user.click(screen.getByRole('menuitemcheckbox', { name: 'Documentos' }))
    await waitFor(() => expect(asked(calls).at(-1)).toBe('/tickets/search?status=Open&urgent=true&category=Maintenance&category=Documents'))
    await user.keyboard('{Escape}{Escape}')

    await waitFor(() => expect(screen.getByRole('button', { name: /Filtros/ })).toHaveTextContent('3'))
    const tags = screen.getByRole('group', { name: 'Filtros ligados' })
    expect(within(tags).getAllByRole('button').map((b) => b.textContent)).toEqual(['Urgentes', 'Manutenção', 'Documentos', 'Limpar filtros'])
    await user.click(within(tags).getByRole('button', { name: 'Tirar o filtro Manutenção' }))
    await waitFor(() => expect(asked(calls).at(-1)).toBe('/tickets/search?status=Open&urgent=true&category=Documents'))
    await user.click(within(screen.getByRole('group', { name: 'Filtros ligados' })).getByRole('button', { name: 'Limpar filtros' }))

    expect(await screen.findByText('Vazamento na garagem')).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Filtros ligados' })).not.toBeInTheDocument()
    expect(asked(calls).at(-1)).toBe('/tickets/search?status=Open')
  })

  it('the time of opening and the order come from the address, and no match under the filters offers to clear them', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Staff'), 'GET /tickets/search': search(() => [line(four[0]!)]) })
    const user = userEvent.setup()
    renderAt('/tickets?status=all&urgent=1&opened=Last3Months&sort=Oldest')

    expect(await screen.findByText('Nenhum chamado combina com os filtros.')).toBeInTheDocument()
    expect(asked(calls)).toEqual(['/tickets/search?urgent=true&opened=Last3Months&sort=Oldest'])
    expect(within(screen.getByRole('group', { name: 'Filtros ligados' })).getByRole('button', { name: 'Tirar o filtro 3 meses' })).toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: 'Limpar filtros' })[0]!)

    expect(await screen.findByText('Vazamento na garagem')).toBeInTheDocument()
    // The order is not a filter: clearing the filters keeps it.
    expect(asked(calls).at(-1)).toBe('/tickets/search?sort=Oldest')
  })

  it('brings 20 requests at a time, the next ones when the end comes near, without repeating a line, and says the total at the end', async () => {
    signIn()
    const reach = endOfList()
    const many = Array.from({ length: 45 }, (_, i) => line(ticket({ id: `t${i}`, number: 100 + i, subject: `Pedido ${i}` })))
    const calls = fakeApi({ 'GET /me': me('Staff'), 'GET /tickets/search': search(() => many) })
    const user = userEvent.setup()
    renderAt('/tickets')

    expect(await screen.findByText('Pedido 19')).toBeInTheDocument()
    expect(screen.queryByText('Pedido 20')).not.toBeInTheDocument()
    expect(screen.queryByText('45 chamados')).not.toBeInTheDocument()

    // A request opened in the meantime pushes the list: the server answers from the protocol number, so nothing repeats.
    many.unshift(line(ticket({ id: 'new', number: 999, subject: 'Chegou agora' })))
    reach()
    expect(await screen.findByText('Pedido 39')).toBeInTheDocument()
    reach()
    expect(await screen.findByText('Pedido 44')).toBeInTheDocument()
    expect(screen.getByText('46 chamados')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /Pedido \d+/ })).toHaveLength(45)
    expect(asked(calls)).toEqual(['/tickets/search?status=Open', '/tickets/search?status=Open&after=119', '/tickets/search?status=Open&after=139'])

    // Another status starts from the beginning.
    await user.click(screen.getByRole('button', { name: 'Todos' }))
    await waitFor(() => expect(asked(calls).at(-1)).toBe('/tickets/search'))
  })

  it('when the next requests fail the list stays, with a way to try again in the same place', async () => {
    signIn()
    const reach = endOfList()
    const many = Array.from({ length: 25 }, (_, i) => line(ticket({ id: `t${i}`, number: 100 + i, subject: `Pedido ${i}` })))
    const page = search(() => many)
    let fail = true
    fakeApi({
      'GET /me': me('Staff'),
      'GET /tickets/search': (body: unknown, url: URL) => (url.searchParams.has('after') && fail ? { status: 500, body: { title: 'O servidor não respondeu.', error_code: 'x' } } : page(body, url)),
    })
    const user = userEvent.setup()
    renderAt('/tickets')

    expect(await screen.findByText('Pedido 19')).toBeInTheDocument()
    reach()
    expect(await screen.findByRole('alert')).toHaveTextContent('O servidor não respondeu.')
    expect(screen.getByText('Pedido 19')).toBeInTheDocument()
    fail = false
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))

    expect(await screen.findByText('Pedido 24')).toBeInTheDocument()
    expect(screen.getByText('25 chamados')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows the shape of the list while it loads, and a way to try again when it fails', async () => {
    signIn()
    let fail = true
    const page = search(() => [line(ticket())])
    fakeApi({
      'GET /me': me('Resident'),
      'GET /tickets/search': (body: unknown, url: URL) => (fail ? { status: 500, body: { title: 'O servidor não respondeu.', error_code: 'x' } } : page(body, url)),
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
      'GET /me': me('Staff'), 'GET /members': members, 'GET /units': units, 'GET /tickets/search': search(fourLines),
      'GET /tickets/t1': { ticket: four[0], messages: [firstMessage] },
      'GET /tickets/t3': { ticket: four[2], messages: [{ ...firstMessage, body: 'O boleto veio em dobro.' }] },
    })
    const user = userEvent.setup()
    renderAt('/tickets?status=all')

    expect(await screen.findByRole('heading', { level: 1, name: 'Chamados' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { level: 2, name: 'Vazamento na garagem' })).toBeInTheDocument()
    expect(screen.getByRole('article', { name: 'Vazamento na garagem' })).toHaveTextContent('Tem água pingando na vaga 12.')
    expect(screen.getByText('Vazamento na garagem', { selector: 'b' }).closest('a')).toHaveAttribute('aria-current', 'page')

    await user.click(screen.getByText('Boleto', { selector: 'b' }))
    expect(await screen.findByText('O boleto veio em dobro.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Boleto' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Chamados' })).toBeInTheDocument()
    expect(screen.getByText('Boleto', { selector: 'b' }).closest('a')).toHaveAttribute('aria-current', 'page')
  })

  it('a request answered leaves the open ones but stays open beside the list', async () => {
    wideScreen()
    signIn()
    let lines = [line(four[0]!), line(four[1]!)]
    fakeApi({
      'GET /me': me('Staff'), 'GET /members': members, 'GET /units': units, 'GET /tickets/search': search(() => lines),
      'GET /tickets/t1': { ticket: four[0], messages: [firstMessage] },
      'POST /tickets/t1/messages': () => {
        lines = [line(ticket({ status: 'Answered', responseState: 'OnTime', firstResponseAt: iso(0) })), line(four[1]!)]
        return { status: 201, body: lines[0]!.ticket }
      },
    })
    const user = userEvent.setup()
    renderAt('/tickets')

    expect(await screen.findByRole('heading', { level: 2, name: 'Vazamento na garagem' })).toBeInTheDocument()
    await user.type(await screen.findByLabelText('Resposta'), 'Vamos olhar hoje.')
    await user.click(screen.getByRole('button', { name: 'Enviar' }))

    await waitFor(() => expect(screen.getByRole('button', { name: 'Abertos 1' })).toBeInTheDocument())
    await waitFor(() => expect(screen.queryByText('Vazamento na garagem', { selector: 'b' })).not.toBeInTheDocument())
    expect(screen.getByRole('heading', { level: 2, name: 'Vazamento na garagem' })).toBeInTheDocument()
  })

  it('on a wide screen the list scrolls by itself and is found where it was left after a request is opened', async () => {
    wideScreen()
    signIn()
    const scrolled: number[] = []
    // jsdom lays nothing out and has no scrolling of its own: the test keeps where the list was sent to.
    Object.assign(HTMLElement.prototype, { scrollTo(options: ScrollToOptions) { scrolled.push(options.top ?? 0) } })
    fakeApi({ 'GET /me': me('Staff'), 'GET /members': members, 'GET /units': units, 'GET /tickets/search': search(fourLines), 'GET /tickets/t1': { ticket: four[0], messages: [firstMessage] }, 'GET /tickets/t2': { ticket: four[1], messages: [firstMessage] } })
    const user = userEvent.setup()
    renderAt('/tickets')

    const list = (await screen.findByRole('list', { name: 'Chamados' })).parentElement!
    list.scrollTop = 240
    fireEvent.scroll(list)
    await user.click(screen.getByText('Portão', { selector: 'b' }))

    expect(await screen.findByRole('heading', { level: 2, name: 'Portão' })).toBeInTheDocument()
    await waitFor(() => expect(scrolled.at(-1)).toBe(240))
    Reflect.deleteProperty(HTMLElement.prototype, 'scrollTo')
  })

  it('opens a request and goes to it', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Resident'), 'GET /tickets/search': search(() => []),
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

/** A card wide enough for the column of properties: jsdom lays nothing out, so the test says the width. */
function roomyCard(width = 800) {
  vi.stubGlobal('ResizeObserver', class {
    constructor(private readonly callback: (entries: { contentRect: { width: number } }[]) => void) {}
    observe() { this.callback([{ contentRect: { width } }]) }
    unobserve() {}
    disconnect() {}
  })
}

const answer: TicketMessage = { id: 'm2', origin: 'Team', mine: false, authorName: 'Paula Teixeira', authorRole: 'Manager', body: 'Consertado.', at: iso(-hour / 2) }

describe('one request', () => {
  it('alone on a phone it shows the way back and the button to close on top, and the status, the deadline, who opened it and the protocol in a line', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Staff'), 'GET /members': members, 'GET /units': units, 'GET /tickets/t1': { ticket: ticket(), messages: [firstMessage] } })
    renderAt('/tickets/t1')

    expect(await screen.findByRole('heading', { level: 1, name: 'Vazamento na garagem' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '‹ Voltar aos chamados' })).toHaveAttribute('href', '/tickets')
    expect(screen.getByRole('button', { name: 'Encerrar chamado' })).toHaveTextContent('Encerrar')
    expect(screen.getByRole('button', { name: 'Mais ações' })).toBeInTheDocument()
    expect(screen.queryByRole('complementary', { name: 'Propriedades' })).not.toBeInTheDocument()
    expect(screen.getByText('Aguardando a equipe')).toBeInTheDocument()
    expect(screen.getByText(/^Resposta até (hoje|amanhã) às /)).toBeInTheDocument()
    expect(await screen.findByText('Marina Dias, 101 · Manutenção · Aberto há 1 hora · Protocolo 41')).toBeInTheDocument()
    expect(screen.getByText('Marina Dias', { selector: 'b' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Conversa (1)' })).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Responder para Marina')).toBeInTheDocument()
  })

  it('says a missed deadline in red words beside the status', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /tickets/t1': { ticket: ticket({ openedByUserId: 'u1', responseState: 'Overdue', responseDueAt: iso(-26 * hour) }), messages: [] } })
    renderAt('/tickets/t1')

    expect(await screen.findByText(/^Atrasado: era até /)).toBeInTheDocument()
  })

  it('the team answers, and closes with the button in sight only after confirming', async () => {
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

    await user.click(screen.getByRole('button', { name: 'Encerrar chamado' }))
    expect(screen.getByText('Quem abriu é avisado.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'PUT')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Encerrar' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'PUT' && c.path === '/tickets/t1/resolve')).toBe(true))
  })

  it('where the column does not fit the team marks the urgency from the menu, and the time of the alert is shown', async () => {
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

  it('on a wide card the properties sit in a column, the urgency changes there with one click and what happened is told in order', async () => {
    wideScreen()
    roomyCard()
    signIn()
    let urgent = false
    const events = [
      { kind: 'Opened', at: iso(-2 * hour), actorName: 'Marina Dias', throughAssistant: true },
      { kind: 'FirstResponse', at: iso(-hour), actorName: 'Paula Teixeira', throughAssistant: false },
      { kind: 'TeamAlerted', at: iso(-hour), actorName: null, throughAssistant: false },
    ]
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /members': members, 'GET /units': units, 'GET /tickets/search': search(() => [line(ticket())]),
      'GET /tickets/t1': () => ({ body: { ticket: ticket({ urgent }), messages: [firstMessage], events } }),
      'PUT /tickets/t1/urgent': (body) => {
        urgent = (body as { urgent: boolean }).urgent
        return { body: ticket({ urgent }) }
      },
    })
    const user = userEvent.setup()
    renderAt('/tickets?status=all')

    const column = within(await screen.findByRole('complementary', { name: 'Propriedades' }))
    expect(column.getByText('Aguardando a equipe', { selector: 'dd span' })).toBeInTheDocument()
    expect(column.getByText(/^Resposta até (hoje|amanhã) às /, { selector: 'dd span' })).toBeInTheDocument()
    expect(column.getByText('Manutenção', { selector: 'dd' })).toBeInTheDocument()
    expect(column.getByText('Sem urgência')).toBeInTheDocument()
    expect(await column.findByText('Marina Dias', { selector: 'dd' })).toBeInTheDocument()
    expect(column.getByText('101', { selector: 'dd' })).toBeInTheDocument()
    // What happened replaces the dates, so nothing is said twice.
    expect(column.queryByText('Aberto', { selector: 'dt' })).not.toBeInTheDocument()
    expect(within(column.getByRole('list', { name: 'Andamento' })).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      expect.stringMatching(/^AbertoMarina Dias · pela assistente · hoje às \d\d:\d\d$/),
      expect.stringMatching(/^Primeira respostaPaula Teixeira · hoje às \d\d:\d\d$/),
      expect.stringMatching(/^Equipe avisada por e-mailhoje às \d\d:\d\d$/),
    ])
    const card = within(screen.getByRole('article', { name: 'Vazamento na garagem' }))
    expect(card.queryByRole('button', { name: 'Mais ações' })).not.toBeInTheDocument()
    expect(card.getByRole('button', { name: 'Encerrar chamado' })).toBeInTheDocument()
    expect(card.getByText('Protocolo 41')).toBeInTheDocument()
    expect(card.getByText('Marina recebe como Paula Souza · Equipe do síndico.')).toBeInTheDocument()

    await user.click(column.getByRole('button', { name: 'Marcar como urgente' }))
    expect(await column.findByText('Urgente')).toBeInTheDocument()
    await user.click(column.getByRole('button', { name: 'Tirar a urgência' }))
    expect(await column.findByText('Sem urgência')).toBeInTheDocument()
    expect(calls.filter((c) => c.method === 'PUT').map((c) => c.body)).toEqual([{ urgent: true }, { urgent: false }])
  })

  it('on a card too narrow for the column the properties are a line under the subject and the deadline stays in sight', async () => {
    wideScreen()
    roomyCard(520)
    signIn()
    fakeApi({
      'GET /me': me('Staff'), 'GET /members': members, 'GET /units': units, 'GET /tickets/search': search(() => [line(ticket())]),
      'GET /tickets/t1': { ticket: ticket(), messages: [firstMessage], events: [] },
    })
    renderAt('/tickets?status=all')

    const card = within(await screen.findByRole('article', { name: 'Vazamento na garagem' }))
    expect(await card.findByText('Marina Dias, 101 · Manutenção · Aberto há 1 hora')).toBeInTheDocument()
    expect(card.getByText(/^Resposta até (hoje|amanhã) às /)).toBeInTheDocument()
    expect(card.getByRole('button', { name: 'Mais ações' })).toBeInTheDocument()
    expect(card.getByRole('button', { name: 'Encerrar chamado' })).toBeInTheDocument()
    expect(screen.queryByRole('complementary', { name: 'Propriedades' })).not.toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Andamento' })).not.toBeInTheDocument()
  })

  it('a resident cannot mark a request as urgent, on a phone or on a wide card, and is not told what the team did', async () => {
    signIn()
    const own = { ticket: ticket({ openedByUserId: 'u1', urgent: true }), messages: [{ ...firstMessage, mine: true, authorName: null }], events: null }
    fakeApi({ 'GET /me': me('Resident'), 'GET /tickets/t1': own, 'GET /tickets/search': search(() => [line(own.ticket, { openerName: null, units: [] })]) })
    const phone = renderAt('/tickets/t1')

    expect(await screen.findByText('Urgente')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Encerrar chamado' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Mais ações' })).not.toBeInTheDocument()
    phone.unmount()

    wideScreen()
    roomyCard()
    renderAt('/tickets')
    const column = within(await screen.findByRole('complementary', { name: 'Propriedades' }))
    expect(column.getByText('Urgente')).toBeInTheDocument()
    expect(column.queryByRole('button', { name: /urgência|urgente/ })).not.toBeInTheDocument()
    expect(column.queryByRole('list', { name: 'Andamento' })).not.toBeInTheDocument()
    expect(column.getByText('Você', { selector: 'dd' })).toBeInTheDocument()
    expect(column.getByText(/^hoje às \d\d:\d\d$/, { selector: 'dd' })).toBeInTheDocument()
    expect(screen.getByLabelText('Nova mensagem')).toBeInTheDocument()
    expect(screen.queryByText(/recebe como/)).not.toBeInTheDocument()
  })

  it('going back from the confirmation closes nothing', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Resident'), 'GET /tickets/t1': { ticket: ticket({ openedByUserId: 'u1' }), messages: [{ ...firstMessage, mine: true }] } })
    const user = userEvent.setup()
    renderAt('/tickets/t1')

    await user.click(await screen.findByRole('button', { name: 'Encerrar chamado' }))
    expect(screen.getByText('Uma nova mensagem reabre o chamado.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(screen.queryByText('Uma nova mensagem reabre o chamado.')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Encerrar chamado' })).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'PUT')).toBe(false)
  })

  it('a resolved request offers no way to close it and warns that a message reopens it', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Resident'),
      'GET /tickets/t1': {
        ticket: ticket({ status: 'Resolved', openedByUserId: 'u1', responseState: 'OnTime', resolvedAt: iso(-hour) }),
        messages: [{ ...firstMessage, mine: true, authorName: null }, answer],
      },
    })
    renderAt('/tickets/t1')

    expect(await screen.findByText('Consertado.')).toBeInTheDocument()
    expect(screen.getByLabelText('Nova mensagem')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Escrever para o síndico')).toBeInTheDocument()
    expect(screen.getByText('Enviar uma mensagem reabre o chamado.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Encerrar chamado' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Mais ações' })).not.toBeInTheDocument()
    expect(screen.getByText('Encerrado há 1 hora')).toBeInTheDocument()
    expect(screen.getByText(/^Você · Manutenção · Aberto há 1 hora · Protocolo 41$/)).toBeInTheDocument()
  })

  it('each message says who wrote it: the person on the left, and the team with name and role and the assistant as automatic on the right', async () => {
    signIn()
    const said: TicketMessage[] = [
      { ...firstMessage, mine: true, authorName: null },
      { id: 'm2', origin: 'Assistant', mine: false, authorName: null, authorRole: null, body: 'Abri o chamado 41.', at: iso(-50 * 60_000) },
      { ...answer, id: 'm3' },
      { id: 'm4', origin: 'Team', mine: false, authorName: null, authorRole: null, body: 'Mensagem antiga.', at: iso(-10 * 60_000) },
    ]
    fakeApi({ 'GET /me': me('Resident'), 'GET /tickets/t1': { ticket: ticket({ openedByUserId: 'u1', status: 'Answered' }), messages: said } })
    renderAt('/tickets/t1')

    const items = within(await screen.findByRole('list', { name: 'Mensagens' })).getAllByRole('listitem')
    expect(items.map((item) => item.querySelector('b')?.textContent)).toEqual(['Você', 'Assistente', 'Paula Teixeira · Síndico', 'Equipe do síndico'])
    expect(within(items[1]!).getByText('Automática')).toBeInTheDocument()
    expect(screen.getAllByText('Automática')).toHaveLength(1)
    expect(screen.getByRole('heading', { name: 'Conversa (4)' })).toBeInTheDocument()
  })

  it('a photo shows inside the conversation where it arrived and one touch enlarges it; another file is a link in the same order', async () => {
    signIn()
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:foto', revokeObjectURL: () => {} }))
    fakeApi({
      'GET /me': me('Manager'), 'GET /members': members, 'GET /units': units,
      'GET /tickets/t1/attachments/a1/file': {},
      'GET /tickets/t1': {
        ticket: ticket(), messages: [firstMessage, { ...answer, at: iso(-10 * 60_000) }],
        attachments: [
          { id: 'a1', fileName: 'foto.png', contentType: 'image/png', size: 10, at: iso(-40 * 60_000), origin: 'Person', mine: false },
          { id: 'a2', fileName: 'laudo.pdf', contentType: 'application/pdf', size: 10, at: iso(-5 * 60_000), origin: 'Person', mine: false },
        ],
      },
    })
    const user = userEvent.setup()
    renderAt('/tickets/t1')

    const photo = await screen.findByRole('button', { name: 'Ampliar a foto foto.png' })
    const items = within(screen.getByRole('list', { name: 'Mensagens' })).getAllByRole('listitem')
    expect(items.map((item) => item.querySelector('b')?.textContent)).toEqual(['Marina Dias', 'Marina Dias', 'Paula Teixeira · Síndico', 'Marina Dias'])
    expect(items[1]).toContainElement(photo)
    expect(within(items[3]!).getByRole('button', { name: 'laudo.pdf' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Arquivos do chamado' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Conversa (4)' })).toBeInTheDocument()

    await user.click(photo)
    expect(await screen.findByRole('img', { name: 'foto.png' })).toHaveAttribute('src', 'blob:foto')
    await user.click(screen.getByRole('button', { name: 'Fechar' }))
    await waitFor(() => expect(screen.queryByRole('img', { name: 'foto.png' })).not.toBeInTheDocument())
  })

  it('the conversation opens at its last message: only the messages scroll beside the list, and the page does on a phone', async () => {
    signIn()
    const reached = vi.fn()
    Element.prototype.scrollIntoView = reached
    const height = vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(900)
    fakeApi({
      'GET /me': me('Staff'), 'GET /members': members, 'GET /units': units, 'GET /tickets/search': search(() => [line(ticket())]),
      'GET /tickets/t1': { ticket: ticket(), messages: [firstMessage, answer] },
    })
    const phone = renderAt('/tickets/t1')
    await screen.findByText('Consertado.')
    expect(reached).toHaveBeenCalledWith({ block: 'end' })
    phone.unmount()

    wideScreen()
    renderAt('/tickets?status=all')
    const list = await screen.findByRole('list', { name: 'Mensagens' })
    expect(list.parentElement).toHaveProperty('scrollTop', 900)
    height.mockRestore()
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
})
