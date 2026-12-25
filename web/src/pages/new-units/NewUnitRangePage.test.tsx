import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { fakeApi, me, renderAt, signIn } from '../../test/server'

const layout = { blockWord: 'Tower', parts: [], units: 0 }
const plan = (mode: string) => ({
  canChooseMode: true, mode,
  floors: mode === 'Floor'
    ? [{ floor: 1, first: '101', last: '117', count: 17 }, { floor: 2, first: '201', last: '217', count: 16 }]
    : [{ floor: null, first: '101', last: '217', count: 116 }],
  blocks: [{ block: 'A', fresh: 33, existing: 0 }, { block: 'B', fresh: 30, existing: 3 }],
  fresh: 63, existing: 3, outside: ['999'],
})

describe('adding several units at once', () => {
  it('shows floor by floor and tower by tower what would be created before anything is saved', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Manager'), 'GET /units/layout': layout,
      'POST /units/range/plan': (body) => ({ body: plan((body as { mode: string }).mode || 'Floor') }),
      'POST /units/range': () => ({ body: { ...plan('Floor'), fresh: 33 } }),
      'GET /units/map': { blockWord: 'Tower', parts: [], counts: { all: 33, empty: 33, missingPhone: 0 }, part: '', blocks: ['A'], block: 'A', units: [] },
    })
    const user = userEvent.setup()
    renderAt('/units/new/range')

    expect(await screen.findByText('Digite a primeira e a última unidade para conferir a lista antes de salvar.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Criar unidades' })).toBeDisabled()
    await user.type(await screen.findByLabelText('Torres (opcional)'), 'A, B')
    await user.type(screen.getByLabelText('Primeira unidade'), '101')
    await user.type(screen.getByLabelText('Última unidade'), '217')
    await user.type(screen.getByLabelText('Números que não existem (opcional)'), '213, 999')

    const floors = await screen.findByRole('list', { name: 'Andar por andar' })
    expect(within(floors).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['1º andar: 101 a 11717 unidades', '2º andar: 201 a 21716 unidades'])
    expect(screen.getByText('Fora deste intervalo: 999')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('63 unidades novas · 3 já existem')
    expect(calls.filter((c) => c.path === '/units/range/plan').at(-1)?.body).toEqual({ part: '', blocks: 'A, B', first: '101', last: '217', mode: '', missing: '213, 999' })
    expect(calls.some((c) => c.path === '/units/range')).toBe(false)

    // The same numbers can run in sequence: the screen supposes floors and lets the person say otherwise.
    await user.click(screen.getByRole('radio', { name: 'Em sequência' }))
    await waitFor(() => expect(within(screen.getByRole('list', { name: 'Andar por andar' })).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['101 a 217116 unidades']))
    await user.click(screen.getByRole('radio', { name: 'Por andar' }))
    await screen.findByText('2º andar:', { exact: false })

    // A tower can be left out of the list.
    await user.click(screen.getByRole('checkbox', { name: 'Torre B' }))
    expect(screen.getByRole('status')).toHaveTextContent('33 unidades novas')
    await user.click(screen.getByRole('button', { name: 'Criar 33 unidades' }))

    expect(await screen.findByText('33 unidades criadas.')).toBeInTheDocument()
    expect(calls.find((c) => c.path === '/units/range')?.body).toEqual({ part: '', blocks: 'A', first: '101', last: '217', mode: 'Floor', missing: '213, 999' })
    expect(screen.getByRole('heading', { name: 'Unidades' })).toBeInTheDocument()
  })

  it('says what the server could not read, asks no mode when only one reading is possible, and starts in the condo open', async () => {
    signIn()
    let readable = false
    const calls = fakeApi({
      'GET /me': me('Manager'),
      'GET /units/layout': { blockWord: 'Block', parts: [{ id: 'p1', name: 'RESIDENCIAL', units: 0 }, { id: 'p2', name: 'ESTACIONAMENTO', units: 0 }], units: 0 },
      'POST /units/range/plan': () => (readable
        ? { body: { canChooseMode: false, mode: 'Sequence', floors: [{ floor: null, first: '1', last: '180', count: 180 }], blocks: [{ block: '', fresh: 180, existing: 0 }], fresh: 180, existing: 0, outside: [] } }
        : { status: 400, body: { title: 'A última unidade vem antes da primeira.', error_code: 'units.range_backwards' } }),
    })
    const user = userEvent.setup()
    renderAt('/units/new/range?part=ESTACIONAMENTO')

    expect(await screen.findByRole('combobox', { name: 'Condomínio' })).toHaveTextContent('Estacionamento')
    await user.type(screen.getByLabelText('Primeira unidade'), '180')
    await user.type(screen.getByLabelText('Última unidade'), '1')
    expect(await screen.findByRole('alert')).toHaveTextContent('A última unidade vem antes da primeira.')
    expect(screen.getByRole('button', { name: 'Criar unidades' })).toBeDisabled()

    readable = true
    await user.clear(screen.getByLabelText('Primeira unidade'))
    await user.type(screen.getByLabelText('Primeira unidade'), '1')
    await user.clear(screen.getByLabelText('Última unidade'))
    await user.type(screen.getByLabelText('Última unidade'), '180')

    expect(await screen.findByRole('button', { name: 'Criar 180 unidades' })).toBeEnabled()
    expect(screen.queryByRole('radio', { name: 'Por andar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
    expect(calls.filter((c) => c.path === '/units/range/plan').at(-1)?.body).toMatchObject({ part: 'ESTACIONAMENTO', first: '1', last: '180' })
  })

  it('a board member sees no form', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Counselor'), 'GET /units/layout': layout })
    renderAt('/units/new/range')
    expect(await screen.findByText('Só a gestão adiciona unidades.')).toBeInTheDocument()
    expect(screen.queryByLabelText('Primeira unidade')).not.toBeInTheDocument()
  })
})
