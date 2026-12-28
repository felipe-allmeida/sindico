import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { fakeApi, me, renderAt, signIn } from '../../test/server'

describe('the building details', () => {
  it('a building with units that gets more than one condo keeps its units in the first of the list', async () => {
    signIn()
    const after = { blockWord: 'Tower', parts: [{ id: 'p1', name: 'RESIDENCIAL', units: 340 }, { id: 'p2', name: 'COMERCIAL', units: 0 }], units: 340 }
    let saved = false
    const calls = fakeApi({
      'GET /me': me('Manager'), 'GET /units/layout': () => ({ body: saved ? after : { blockWord: 'Block', parts: [], units: 340 } }),
      'PUT /units/layout': () => { saved = true; return { body: after } },
    })
    const user = userEvent.setup()
    renderAt('/building')

    expect(await screen.findByRole('heading', { name: 'Dados do prédio' })).toBeInTheDocument()
    expect(await screen.findByRole('radio', { name: 'Um só' })).toBeChecked()
    expect(screen.queryByLabelText('Condomínio 1')).not.toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: 'Mais de um' }))
    expect(screen.getByText('As 340 unidades de hoje ficam aqui.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Condomínio 1'), 'Residencial')
    await user.type(screen.getByLabelText('Condomínio 2'), 'Comercial')
    await user.click(screen.getByRole('radio', { name: 'Torres' }))
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Salvo')
    expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ blockWord: 'Tower', parts: [{ id: null, name: 'Residencial' }, { id: null, name: 'Comercial' }] })
    expect(await screen.findByText('340 unidades')).toBeInTheDocument()
  })

  it('a name is corrected by its id, a condo with units is not removed, and one without is', async () => {
    signIn()
    const parts = [{ id: 'p1', name: 'RESIDENCIAL', units: 96 }, { id: 'p2', name: 'COMERCIAL', units: 0 }, { id: 'p3', name: 'GARAGEM', units: 0 }]
    const calls = fakeApi({
      'GET /me': me('Manager'), 'GET /units/layout': { blockWord: 'Tower', parts, units: 96 },
      'PUT /units/layout': () => ({ body: { blockWord: 'Tower', parts: [parts[0], { id: 'p2', name: 'LOJAS', units: 0 }], units: 96 } }),
    })
    const user = userEvent.setup()
    renderAt('/building')

    expect(await screen.findByLabelText('Condomínio 1')).toHaveValue('Residencial')
    expect(screen.queryByRole('button', { name: 'Remover o condomínio 1' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Remover o condomínio 3' }))
    await user.clear(screen.getByLabelText('Condomínio 2'))
    await user.type(screen.getByLabelText('Condomínio 2'), 'Lojas')
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Salvo')
    expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ blockWord: 'Tower', parts: [{ id: 'p1', name: 'Residencial' }, { id: 'p2', name: 'Lojas' }] })
  })

  it('going back to one condo is refused by the server while units are in more than one, and the screen says why', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Manager'),
      'GET /units/layout': { blockWord: 'Block', parts: [{ id: 'p1', name: 'RESIDENCIAL', units: 10 }, { id: 'p2', name: 'COMERCIAL', units: 4 }], units: 14 },
      'PUT /units/layout': () => ({ status: 409, body: { title: 'Há unidades em mais de um condomínio.', error_code: 'units.parts_in_use' } }),
    })
    const user = userEvent.setup()
    renderAt('/building')

    await user.click(await screen.findByRole('radio', { name: 'Um só' }))
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Há unidades em mais de um condomínio.')
    expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ blockWord: 'Block', parts: [] })
  })

  it('a board member and a resident do not change it', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Counselor') })
    renderAt('/building')
    expect(await screen.findByText('Só a gestão altera os dados do prédio.')).toBeInTheDocument()
    expect(calls.some((c) => c.path === '/units/layout')).toBe(false)
  })
})
