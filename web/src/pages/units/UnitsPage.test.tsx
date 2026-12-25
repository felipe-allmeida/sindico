import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { choose, fakeApi, me, renderAt, signIn } from '../../test/server'

const narrow = window.matchMedia
const onWideScreen = () => { window.matchMedia = (query: string) => ({ ...narrow(query), matches: true }) }
afterEach(() => { window.matchMedia = narrow })

const small = {
  blockWord: 'Block', parts: [], counts: { all: 5, empty: 1, missingPhone: 1 }, part: '', blocks: [''], block: '',
  units: [
    { id: 'a', number: '101', group: 'f1', people: 2, missingPhone: false },
    { id: 'b', number: '102', group: 'f1', people: 0, missingPhone: false },
    { id: 'c', number: '201', group: 'f2', people: 1, missingPhone: true },
    { id: 'd', number: 'COB 1', group: '', people: 1, missingPhone: false },
    { id: 'e', number: 'LOJA 2', group: '', people: 1, missingPhone: false },
  ],
}
const floor = {
  total: 2, units: [
    { id: 'a', part: '', block: '', number: '101', people: [
      { userId: 'u2', name: 'Marina Dias', kind: 'Tenant', livesHere: true, missingPhone: false },
      { userId: 'u1', name: 'Paula Souza', kind: 'Owner', livesHere: false, missingPhone: false },
    ] },
    { id: 'b', part: '', block: '', number: '102', people: [] },
  ],
}

describe('the building floor by floor', () => {
  it('draws a square for each unit, named by what it lacks, with no name of a person', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Manager'), 'GET /units/map': small })
    renderAt('/units')

    expect(await screen.findByRole('link', { name: 'Unidade 101, 2 pessoas' })).toHaveAttribute('href', '/units/a')
    expect(screen.getByRole('link', { name: 'Unidade 102, Sem ninguém' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Unidade 201, 1 pessoa · Falta telefone' })).toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: 'Mostrar' })).getAllByRole('button').map((b) => b.textContent)).toEqual(['Todas 5', 'Sem ninguém 1', 'Sem telefone 1'])
    // A number that follows no pattern goes to the last line; a floor says on a phone what it lacks.
    expect(screen.getAllByRole('button', { name: /Ver os nomes/ }).map((b) => b.getAttribute('aria-label'))).toEqual(
      ['Ver os nomes: 1º andar', 'Ver os nomes: 2º andar', 'Ver os nomes: Outras'])
    expect(screen.getByText('2 unidades · 1 sem ninguém')).toBeInTheDocument()
    expect(screen.queryByText('Marina Dias')).not.toBeInTheDocument()
    // One tower and one condo: nothing to choose.
    expect(screen.queryByRole('group', { name: 'Bloco' })).not.toBeInTheDocument()
  })

  it('touching a floor shows its units with the names, and an owner with a tenant does not live there', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Manager'), 'GET /units/map': small, 'GET /units/cards': floor })
    const user = userEvent.setup()
    renderAt('/units')

    await user.click(await screen.findByRole('button', { name: 'Ver os nomes: 1º andar' }))

    expect(await screen.findByRole('heading', { name: '1º andar' })).toBeInTheDocument()
    expect(calls.at(-1)?.path).toBe('/units/cards?group=f1')
    const cards = within(screen.getByRole('list', { name: 'Unidades encontradas' })).getAllByRole('link')
    expect(cards.map((card) => card.getAttribute('href'))).toEqual(['/units/a', '/units/b'])
    expect(cards[0]).toHaveTextContent('Marina Dias · Inquilino')
    expect(cards[0]).toHaveTextContent('Paula Souza · Proprietário · não mora aqui')
    expect(cards[1]).toHaveTextContent('Ninguém cadastrado')

    await user.click(screen.getByRole('button', { name: 'Todos os andares' }))
    expect(screen.getByRole('link', { name: 'Unidade 101, 2 pessoas' })).toBeInTheDocument()
  })

  it('the line of the numbers with no pattern asks for the group with no name', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Manager'), 'GET /units/map': small, 'GET /units/cards': { total: 0, units: [] } })
    renderAt('/units?line=x')

    expect(await screen.findByRole('heading', { name: 'Outras' })).toBeInTheDocument()
    await waitFor(() => expect(calls.some((c) => c.path === '/units/cards?group=')).toBe(true))
    expect(screen.getByRole('button', { name: 'Todas as unidades' })).toBeInTheDocument()
  })
})

describe('filters and search', () => {
  const found = (from: number, count: number, total: number) => ({
    total, units: Array.from({ length: count }, (_, i) => ({ id: `u${from + i}`, part: 'RESIDENCIAL', block: 'B', number: String(101 + from + i), people: [] })),
  })

  it('a filter lists the units of the whole building, sixty at a time, saying where each one is', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Counselor'),
      'GET /units/map': { ...small, parts: ['RESIDENCIAL', 'COMERCIAL'], part: 'RESIDENCIAL', blocks: ['A', 'B'], block: 'A', blockWord: 'Tower' },
      'GET /units/cards?filter=Empty': found(0, 60, 61), 'GET /units/cards?filter=Empty&skip=60': found(60, 1, 61),
    })
    const user = userEvent.setup()
    renderAt('/units?filter=Empty')

    expect(await screen.findByText('60 de 61')).toBeInTheDocument()
    expect(screen.getAllByText('Residencial, Torre B')).toHaveLength(60)
    expect(screen.getByRole('button', { name: 'Sem ninguém 1' })).toHaveAttribute('aria-pressed', 'true')
    // The condo and the tower are not asked while the list crosses the building.
    expect(screen.queryByRole('group', { name: 'Condomínio' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Mostrar mais' }))
    await waitFor(() => expect(within(screen.getByRole('list', { name: 'Unidades encontradas' })).getAllByRole('link')).toHaveLength(61))
    expect(screen.queryByRole('button', { name: 'Mostrar mais' })).not.toBeInTheDocument()
    expect(calls.filter((c) => c.path.startsWith('/units/cards')).map((c) => c.path)).toEqual(['/units/cards?filter=Empty', '/units/cards?filter=Empty&skip=60'])
  })

  it('the search goes to the server with what was typed, and nothing found offers the way back', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Manager'), 'GET /units/map': small, 'GET /units/cards': { total: 0, units: [] } })
    const user = userEvent.setup()
    renderAt('/units')

    await user.type(await screen.findByRole('searchbox', { name: 'Unidade ou nome' }), 'ana')
    expect(await screen.findByText('Nenhuma unidade encontrada. Confira o número ou o nome digitado.')).toBeInTheDocument()
    expect(calls.some((c) => c.path === '/units/cards?q=ana')).toBe(true)

    await user.click(screen.getByRole('button', { name: 'Ver todas as unidades' }))
    expect(screen.getByRole('link', { name: 'Unidade 101, 2 pessoas' })).toBeInTheDocument()
  })
})

describe('any number of condos and towers', () => {
  const towers = (count: number) => Array.from({ length: count }, (_, i) => String(i + 1))

  it('up to three condos and four towers sit side by side, and choosing one asks for its map', async () => {
    onWideScreen()
    signIn()
    const calls = fakeApi({
      'GET /me': me('Manager'),
      'GET /units/map': { ...small, blockWord: 'Tower', parts: ['RESIDENCIAL', 'COMERCIAL', 'ESTACIONAMENTO'], part: 'RESIDENCIAL', blocks: towers(4), block: '1' },
    })
    const user = userEvent.setup()
    renderAt('/units')

    const condos = await screen.findByRole('group', { name: 'Condomínio' })
    expect(within(condos).getAllByRole('button').map((b) => b.textContent)).toEqual(['Residencial', 'Comercial', 'Estacionamento'])
    expect(within(screen.getByRole('group', { name: 'Torre' })).getAllByRole('button').map((b) => b.textContent)).toEqual(['Torre 1', 'Torre 2', 'Torre 3', 'Torre 4'])

    await user.click(within(screen.getByRole('group', { name: 'Torre' })).getByRole('button', { name: 'Torre 3' }))
    await waitFor(() => expect(calls.at(-1)?.path).toBe('/units/map?block=3'))
    await user.click(within(condos).getByRole('button', { name: 'Comercial' }))
    await waitFor(() => expect(calls.at(-1)?.path).toBe('/units/map?part=COMERCIAL'))
  })

  it('more than that become a list to choose from; a phone holds three towers side by side', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Manager'),
      'GET /units/map': { ...small, blockWord: 'Tower', parts: ['A', 'B', 'C', 'D'], part: 'A', blocks: towers(4), block: '1' },
    })
    const user = userEvent.setup()
    renderAt('/units')

    await screen.findByRole('link', { name: 'Unidade 101, 2 pessoas' })
    expect(screen.queryByRole('group', { name: 'Torre' })).not.toBeInTheDocument()
    await choose(user, 'Torre', 'Torre 4')
    await waitFor(() => expect(calls.at(-1)?.path).toBe('/units/map?block=4'))
    await choose(user, 'Condomínio', 'D')
    await waitFor(() => expect(calls.at(-1)?.path).toBe('/units/map?part=D'))
  })
})

describe('adding units', () => {
  it('one button opens the ways, starting where the person was; the spreadsheet is for who manages people', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Manager'), 'GET /units/layout': { blockWord: 'Tower', parts: [], units: 5 },
      'GET /units/map': { ...small, blockWord: 'Tower', blocks: ['A', 'B'], block: 'B' },
    })
    const user = userEvent.setup()
    renderAt('/units')

    await user.click(await screen.findByRole('button', { name: 'Adicionar unidades' }))
    const sheet = screen.getByRole('dialog', { name: 'Adicionar unidades' })
    expect(within(sheet).getAllByRole('button').map((b) => b.textContent)).toEqual([
      expect.stringContaining('Uma unidade'), expect.stringContaining('Várias de uma vez'), expect.stringContaining('Planilha'),
    ])
    await user.click(within(sheet).getByRole('button', { name: /Várias de uma vez/ }))
    expect(await screen.findByRole('heading', { name: 'Várias de uma vez' })).toBeInTheDocument()
    expect(await screen.findByLabelText('Torres (opcional)')).toHaveValue('B')
  })

  it('a building with no units shows the ways on the screen, and a board member only reads', async () => {
    const nothing = { blockWord: 'Block', parts: [], counts: { all: 0, empty: 0, missingPhone: 0 }, part: '', blocks: [], block: '', units: [] }
    signIn()
    fakeApi({ 'GET /me': me('Manager'), 'GET /units/map': nothing })
    const first = renderAt('/units')
    const ways = within(await screen.findByRole('list', { name: 'Adicionar unidades' })).getAllByRole('link')
    expect(ways.map((way) => way.getAttribute('href'))).toEqual(['/units/new', '/units/new/range', '/units/import'])
    expect(screen.queryByRole('button', { name: 'Adicionar unidades' })).not.toBeInTheDocument()
    first.unmount()

    fakeApi({ 'GET /me': me('Counselor'), 'GET /units/map': small })
    renderAt('/units')
    await screen.findByRole('link', { name: 'Unidade 101, 2 pessoas' })
    expect(screen.queryByRole('button', { name: 'Adicionar unidades' })).not.toBeInTheDocument()
  })

  it('a condo with no units yet offers the ways for it', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Manager'),
      'GET /units/map': { ...small, parts: ['RESIDENCIAL', 'COMERCIAL'], part: 'COMERCIAL', blocks: [], block: '', units: [] },
    })
    renderAt('/units?part=COMERCIAL')

    expect(await screen.findByText('Nenhuma unidade em Comercial ainda. Escolha como adicionar.')).toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: 'Adicionar unidades' })).getAllByRole('link')[0]).toHaveAttribute('href', '/units/new?part=COMERCIAL')
  })
})
