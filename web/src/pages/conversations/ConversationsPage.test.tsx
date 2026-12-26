import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeApi, me, renderAt, signIn } from '../../test/server'

/** A wide screen, where the list and the conversation open sit side by side. */
function wideScreen() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: true, media: query, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false,
  }))
}

describe('conversations', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('the team sees on the home page how the assistant was used and what stays open', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Manager'),
      'GET /conversations/summary': { days: 30, people: 4, messages: 12, asks: 12, answered: 7, noAnswer: 3, requestsOpened: 2, unanswered: [{ userId: 'u7', text: 'quais operadoras de internet atendem o prédio?', at: '2026-12-08T18:01:00Z' }] },
      'GET /tickets/overview': { days: 30, stalledDays: 3, stalled: 1, oldest: [{ id: 't1', number: 41, subject: 'Portão travando', status: 'Open', openedAt: '2026-12-01T10:00:00Z' }], opened: 5, byCategory: [{ category: 'Maintenance', count: 4 }, { category: 'Billing', count: 1 }], resolved: 2, averageResolutionHours: 20 },
    })
    renderAt('/')

    // The questions nobody answered wait on the home page in one line that leads to where they are answered, as the request stalled for days.
    expect(await screen.findByRole('link', { name: /3 perguntas sem resposta/ })).toHaveAttribute('href', '/info')
    expect(screen.getByRole('link', { name: /Portão travando/ })).toHaveAttribute('href', '/tickets/t1')
    expect(await screen.findByRole('link', { name: /Respondidos pela assistente/ })).toHaveTextContent('7 de 12')
  })

  const members = [
    { userId: 'u7', name: 'Rita Moradora', email: 'rita@predio.test', role: 'Resident' },
    { userId: 'u8', name: 'Bruno Reis', email: 'bruno@predio.test', role: 'Resident' },
  ]
  const units = [{ id: 'n1', part: '', block: 'A', number: '104', residents: [{ userId: 'u8', kind: 'Owner' }] }]
  const rita = { userId: 'u7', lastAt: '2026-12-08T18:02:00Z', asked: 2, lastText: 'quanto custa reservar o coliving?', lastOutcome: 'NoAnswer' }
  const bruno = { userId: 'u8', lastAt: '2026-12-07T11:00:00Z', asked: 1, lastText: '', lastOutcome: 'RequestOpened' }
  const month = { from: '2026-12-01', to: '2026-12-25', asks: 22, answered: 18 }
  const talk = [
    { id: 'm1', fromPerson: true, text: 'quanto custa reservar o coliving?', files: 0, at: '2026-12-08T18:01:00Z' },
    { id: 'm2', fromPerson: false, text: 'Custa R$ 350,00 por reserva.', files: 0, at: '2026-12-08T18:01:01Z' },
  ]
  const building = { 'GET /me': me('Manager'), 'GET /members': members, 'GET /units': units }

  it('the list shows each person with the unit, the last message, the last result and what the assistant settled in the month', async () => {
    signIn()
    fakeApi({ ...building, 'GET /conversations': { items: [rita, bruno], noAnswer: 1, month } })
    renderAt('/conversations')

    const first = await screen.findByRole('link', { name: /Rita Moradora/ })
    expect(first).toHaveAttribute('href', '/conversations/u7')
    expect(within(first).getByText('quanto custa reservar o coliving?')).toBeInTheDocument()
    // The result is an icon with a name: a screen reader says it, the colour only repeats it.
    expect(within(first).getByRole('img', { name: 'Sem resposta' })).toBeInTheDocument()
    const second = screen.getByRole('link', { name: /Bruno Reis/ })
    expect(within(second).getByRole('img', { name: 'Virou chamado' })).toBeInTheDocument()
    expect(await within(second).findByText('A 104 · Mensagem sem texto, como um áudio.')).toBeInTheDocument()
    expect(screen.getByText('18 de 22')).toBeInTheDocument()
    expect(screen.getByText('pedidos respondidos sem a equipe neste mês')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('2 conversas')
    expect(screen.getByRole('button', { name: 'Sem resposta 1' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: 'Todas' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('a conversation that ended no ask has no result, and a month without asks says nothing', async () => {
    signIn()
    fakeApi({ ...building, 'GET /conversations': { items: [{ ...rita, lastOutcome: null }], noAnswer: 0, month: { ...month, asks: 0, answered: 0 } } })
    renderAt('/conversations')

    const row = await screen.findByRole('link', { name: /Rita Moradora/ })
    expect(within(row).queryByRole('img')).not.toBeInTheDocument()
    expect(screen.queryByText(/sem a equipe neste mês/)).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('1 conversa')
  })

  it('each filter is asked to the server and kept in the address of the conversations it leaves', async () => {
    signIn()
    const calls = fakeApi({
      ...building,
      'GET /conversations': { items: [rita, bruno], noAnswer: 1, month },
      'GET /conversations?outcome=NoAnswer': { items: [rita], noAnswer: 1, month },
      'GET /conversations?outcome=RequestOpened': { items: [bruno], noAnswer: 1, month },
    })
    const user = userEvent.setup()
    renderAt('/conversations')

    await user.click(await screen.findByRole('button', { name: 'Sem resposta 1' }))

    await waitFor(() => expect(screen.queryByRole('link', { name: /Bruno Reis/ })).not.toBeInTheDocument())
    expect(screen.getByRole('link', { name: /Rita Moradora/ })).toHaveAttribute('href', '/conversations/u7?outcome=NoAnswer')
    expect(screen.getByRole('button', { name: 'Sem resposta 1' })).toHaveAttribute('aria-pressed', 'true')

    await user.click(screen.getByRole('button', { name: 'Viraram chamado' }))

    expect(await screen.findByRole('link', { name: /Bruno Reis/ })).toHaveAttribute('href', '/conversations/u8?outcome=RequestOpened')
    expect(screen.queryByRole('link', { name: /Rita Moradora/ })).not.toBeInTheDocument()
    expect(calls.filter((c) => c.path.startsWith('/conversations')).map((c) => c.path)).toEqual(['/conversations', '/conversations?outcome=NoAnswer', '/conversations?outcome=RequestOpened'])
  })

  it('the search is asked to the server once the typing stops, and what finds nothing offers to clear it', async () => {
    signIn()
    const calls = fakeApi({
      ...building,
      'GET /conversations': { items: [rita, bruno], noAnswer: 1, month },
      'GET /conversations?q=port%C3%A3o': { items: [], noAnswer: 1, month },
    })
    const user = userEvent.setup()
    renderAt('/conversations')

    await user.type(await screen.findByRole('searchbox', { name: 'Buscar por pessoa, unidade ou texto' }), 'portão')

    expect(await screen.findByText('Nenhuma conversa encontrada.')).toBeInTheDocument()
    // One request for the whole word, not one for each letter.
    expect(calls.filter((c) => c.path.startsWith('/conversations')).map((c) => c.path)).toEqual(['/conversations', '/conversations?q=port%C3%A3o'])

    await user.click(screen.getAllByRole('button', { name: 'Limpar a busca' })[0]!)

    expect(await screen.findByRole('link', { name: /Rita Moradora/ })).toBeInTheDocument()
  })

  it('a filter that leaves nothing says so, and a building where nobody wrote says that', async () => {
    signIn()
    fakeApi({ ...building, 'GET /conversations': { items: [], noAnswer: 0, month }, 'GET /conversations?outcome=RequestOpened': { items: [], noAnswer: 0, month } })
    const user = userEvent.setup()
    renderAt('/conversations')

    expect(await screen.findByText('Ninguém conversou com a assistente ainda.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Viraram chamado' }))

    expect(await screen.findByText('Nenhuma conversa com este resultado.')).toBeInTheDocument()
  })

  it('on a phone the list opens the conversation alone, read only, with the way back that keeps the filter', async () => {
    signIn()
    fakeApi({ ...building, 'GET /conversations?outcome=NoAnswer': { items: [rita], noAnswer: 1, month }, 'GET /conversations/u7': talk })
    const user = userEvent.setup()
    renderAt('/conversations?outcome=NoAnswer')

    await user.click(await screen.findByRole('link', { name: /Rita Moradora/ }))

    expect(await screen.findByText('Custa R$ 350,00 por reserva.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Rita Moradora' })).toBeInTheDocument()
    expect(screen.getByText('Só leitura: aqui quem responde é a assistente, pelo WhatsApp.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Voltar às conversas/ })).toHaveAttribute('href', '/conversations?outcome=NoAnswer')
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
  })

  it('on a wide screen the first conversation opens beside the list, and the one picked takes its place', async () => {
    wideScreen()
    signIn()
    fakeApi({
      ...building,
      'GET /conversations': { items: [rita, bruno], noAnswer: 1, month },
      'GET /conversations/u7': talk,
      'GET /conversations/u8': [{ id: 'm9', fromPerson: true, text: 'O portão parou no meio.', files: 0, at: '2026-12-07T11:00:00Z' }],
    })
    const user = userEvent.setup()
    renderAt('/conversations')

    expect(await screen.findByText('Custa R$ 350,00 por reserva.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Rita Moradora/ })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('searchbox')).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: /Bruno Reis/ }))

    expect(await screen.findByText('O portão parou no meio.')).toBeInTheDocument()
    expect(screen.getByRole('article', { name: 'Bruno Reis' })).toHaveTextContent('A 104')
    expect(screen.getByRole('link', { name: /Bruno Reis/ })).toHaveAttribute('aria-current', 'page')
    expect(screen.queryByText('Custa R$ 350,00 por reserva.')).not.toBeInTheDocument()
  })

  it('the list that could not be read says why and offers to try again', async () => {
    signIn()
    fakeApi({ ...building, 'GET /conversations': () => ({ status: 403, body: { title: 'Você não tem permissão para isso.', error_code: 'auth.forbidden' } }) })
    renderAt('/conversations')

    expect(await screen.findByText('Você não tem permissão para isso.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument()
  })

  it.each(['Resident', 'Counselor', 'Staff'] as const)('a %s has no link to the conversations', async (role) => {
    signIn()
    fakeApi({ 'GET /me': me(role), 'GET /building/areas': [] })
    renderAt('/areas')

    expect(await screen.findByText('Nenhuma área comum ainda.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Conversas' })).not.toBeInTheDocument()
  })

  it.each(['Manager', 'DeputyManager'] as const)('the %s has the link to the conversations', async (role) => {
    signIn()
    fakeApi({ 'GET /me': me(role), 'GET /building/areas': [] })
    renderAt('/areas')

    expect(await screen.findByText('Nenhuma área comum ainda.')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Conversas' })[0]).toHaveAttribute('href', '/conversations')
  })
})
