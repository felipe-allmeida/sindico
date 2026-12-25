import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { choose, fakeApi, me, optionsOf, renderAt, signIn } from '../../test/server'

const map = (over: object = {}) => ({ blockWord: 'Tower', parts: [], counts: { all: 2, empty: 2, missingPhone: 0 }, part: '', blocks: ['A', 'B'], block: 'A', units: [], ...over })

describe('adding one unit', () => {
  it('asks the tower among the ones that exist and the number, and goes back to the list saying it', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Manager'), 'GET /units/map': map(), 'POST /units': () => ({ body: { created: 1, alreadyExisting: 0, ids: ['n1'] } }) })
    const user = userEvent.setup()
    renderAt('/units/new?block=B')

    expect(await screen.findByRole('heading', { name: 'Uma unidade' })).toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Condomínio' })).not.toBeInTheDocument()
    expect((await optionsOf(user, 'Torre')).map((o) => o.textContent)).toEqual(['Torre A', 'Torre B', 'Outra torre…'])
    await user.click(screen.getByRole('button', { name: 'Adicionar' }))
    expect(await screen.findByText('Informe o número da unidade.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'POST')).toBe(false)

    await user.type(screen.getByLabelText('Número'), '105')
    await user.click(screen.getByRole('button', { name: 'Adicionar' }))

    expect(await screen.findByText('A unidade 105 foi adicionada.')).toBeInTheDocument()
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ part: '', block: 'B', numbers: ['105'] })
    expect(screen.getByRole('heading', { name: 'Unidades' })).toBeInTheDocument()
    expect(calls.at(-1)?.path).toBe('/units/map?block=B')
  })

  it('with more than one condo it is the first field, only among the registered, and a new tower is typed', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Manager'), 'GET /units/map': map({ parts: ['RESIDENCIAL', 'COMERCIAL'], part: 'COMERCIAL' }),
      'GET /units/n2': { id: 'n2', part: 'COMERCIAL', block: 'C', number: 'LOJA 1', people: [] }, 'GET /units/layout': { blockWord: 'Tower', parts: [], units: 0 }, 'GET /members': [],
      'POST /units': () => ({ body: { created: 1, alreadyExisting: 0, ids: ['n2'] } }),
    })
    const user = userEvent.setup()
    renderAt('/units/new?part=COMERCIAL')

    expect((await optionsOf(user, 'Condomínio')).map((o) => o.textContent)).toEqual(['Residencial', 'Comercial'])
    expect(screen.getByText('Quem é de uma unidade vê as contas do condomínio dela e a conta geral.')).toBeInTheDocument()
    await choose(user, 'Torre', 'Outra torre…')
    await user.type(screen.getByLabelText('Nome da torre'), 'C')
    await user.type(screen.getByLabelText('Número'), 'loja 1')
    await user.click(screen.getByRole('button', { name: 'Adicionar e cadastrar morador' }))

    expect(await screen.findByRole('heading', { name: 'Unidade LOJA 1' })).toBeInTheDocument()
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ part: 'COMERCIAL', block: 'C', numbers: ['loja 1'] })
  })

  it('a unit that already exists stays on the form, and a board member sees no form', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Manager'), 'GET /units/map': map({ blocks: [''], block: '' }), 'POST /units': () => ({ body: { created: 0, alreadyExisting: 1, ids: [] } }) })
    const user = userEvent.setup()
    const first = renderAt('/units/new')

    await user.type(await screen.findByLabelText('Número'), '101')
    expect(screen.getByLabelText('Torre (opcional)')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Adicionar' }))
    expect(await screen.findByText('Esta unidade já existe.')).toBeInTheDocument()
    first.unmount()

    fakeApi({ 'GET /me': me('Counselor'), 'GET /units/map': map() })
    renderAt('/units/new')
    expect(await screen.findByText('Só a gestão adiciona unidades.')).toBeInTheDocument()
    expect(screen.queryByLabelText('Número')).not.toBeInTheDocument()
  })
})
