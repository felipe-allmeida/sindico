import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { choose, fakeApi, me, optionsOf, renderAt, signIn } from '../../test/server'

const layout = { blockWord: 'Tower', parts: [{ id: 'p1', name: 'RESIDENCIAL', units: 2 }, { id: 'p2', name: 'COMERCIAL', units: 0 }], units: 2 }
const unit = {
  id: 'un1', part: 'RESIDENCIAL', block: 'A', number: '101', people: [
    { userId: 'u2', name: 'Marina Dias', kind: 'Tenant', livesHere: true, phone: '5551999990000', email: 'marina@predio.test', role: 'Resident' },
    { userId: 'u1', name: 'Paula Souza', kind: 'Owner', livesHere: false, phone: null, email: 'paula@predio.test', role: 'Manager' },
  ],
}
const members = [
  { userId: 'u1', name: 'Paula Souza', email: 'paula@predio.test', role: 'Manager', phone: null },
  { userId: 'u2', name: 'Marina Dias', email: 'marina@predio.test', role: 'Resident', phone: '5551999990000' },
  { userId: 'u3', name: 'Bruno Reis', email: 'bruno@predio.test', role: 'Resident', phone: null },
]

describe('the page of a unit', () => {
  it('shows where it is and its people with relation and contacts, and the way back opens its tower', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Counselor'), 'GET /units/un1': unit, 'GET /units/layout': layout })
    renderAt('/units/un1')

    expect(await screen.findByRole('heading', { name: 'Unidade 101' })).toBeInTheDocument()
    expect(await screen.findByText('Residencial, Torre A')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '‹ Unidades' })).toHaveAttribute('href', '/units?part=RESIDENCIAL&block=A')
    expect(screen.getByText('Inquilino')).toBeInTheDocument()
    expect(screen.getByText('Proprietário · não mora aqui')).toBeInTheDocument()
    expect(screen.getByText(/\(51\) 99999-0000 · marina@predio.test/)).toBeInTheDocument()
    expect(screen.getByText('Falta telefone')).toBeInTheDocument()
    expect(screen.getByText('Síndico')).toBeInTheDocument()
    // The board member reads and changes nothing.
    expect(screen.queryByRole('button', { name: 'Corrigir unidade' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Vincular pessoa' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Tirar/ })).not.toBeInTheDocument()
  })

  it('the team corrects the condo, the tower and the number; a unit with people is not deleted', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Manager'), 'GET /units/un1': unit, 'GET /units/layout': layout, 'GET /members': members, 'PUT /units/un1': () => ({ status: 204 }) })
    const user = userEvent.setup()
    renderAt('/units/un1')

    await user.click(await screen.findByRole('button', { name: 'Corrigir unidade' }))
    expect(screen.getByLabelText('Torre (opcional)')).toHaveValue('A')
    expect(screen.queryByRole('button', { name: /Apagar/ })).not.toBeInTheDocument()
    await user.clear(screen.getByLabelText('Número'))
    await user.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(await screen.findByText('Informe o número da unidade.')).toBeInTheDocument()

    await choose(user, 'Condomínio', 'Comercial')
    await user.type(screen.getByLabelText('Número'), ' 102 ')
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByRole('status')).toHaveTextContent('A unidade Comercial A 102 foi corrigida.')
    expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ part: 'COMERCIAL', block: 'A', number: '102' })
  })

  it('an empty unit can be deleted, after asking, and the list says it; history keeps it', async () => {
    const empty = { ...unit, part: '', block: '', people: [] }
    signIn()
    let refuse = true
    const calls = fakeApi({
      'GET /me': me('Manager'), 'GET /units/un1': empty, 'GET /units/layout': { blockWord: 'Block', parts: [], units: 1 }, 'GET /members': members,
      'GET /units/map': { blockWord: 'Block', parts: [], counts: { all: 0, empty: 0, missingPhone: 0 }, part: '', blocks: [], block: '', units: [] },
      'DELETE /units/un1': () => (refuse
        ? { status: 409, body: { title: 'Esta unidade tem chamados, reservas, votos ou pagamentos e por isso fica.', error_code: 'units.has_history' } }
        : { status: 204 }),
    })
    const user = userEvent.setup()
    renderAt('/units/un1')

    expect(await screen.findByText('Ninguém cadastrado nesta unidade.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Corrigir unidade' }))
    expect(screen.queryByRole('combobox', { name: 'Condomínio' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Apagar a unidade 101' }))
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Sim, apagar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Esta unidade tem chamados, reservas, votos ou pagamentos e por isso fica.')

    refuse = false
    await user.click(screen.getByRole('button', { name: 'Apagar a unidade 101' }))
    await user.click(screen.getByRole('button', { name: 'Sim, apagar' }))
    expect(await screen.findByText('A unidade 101 foi apagada.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Unidades' })).toBeInTheDocument()
  })

  it('links a person not yet in the unit and takes one out after asking', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /units/un1': unit, 'GET /units/layout': layout, 'GET /members': members,
      'PUT /units/un1/residents/u3': () => ({ status: 204 }), 'DELETE /units/un1/residents/u2': () => ({ status: 204 }),
    })
    const user = userEvent.setup()
    renderAt('/units/un1')

    await user.click(await screen.findByRole('button', { name: 'Vincular pessoa' }))
    expect((await optionsOf(user, 'Pessoa')).map((o) => o.textContent)).toEqual(['Escolha…', 'Bruno Reis'])
    await choose(user, 'Pessoa', 'Bruno Reis')
    await choose(user, 'Relação com a unidade', 'Mora na unidade')
    await user.click(screen.getByRole('button', { name: 'Vincular' }))
    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')).toMatchObject({ path: '/units/un1/residents/u3', body: { kind: 'Dweller' } }))

    await user.click(screen.getByRole('button', { name: 'Tirar Marina Dias da unidade 101' }))
    expect(screen.getByText('A pessoa continua cadastrada no prédio.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Sim, tirar' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'DELETE' && c.path === '/units/un1/residents/u2')).toBe(true))
  })

  it('a unit that does not exist says so', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Manager'), 'GET /units/layout': layout, 'GET /units/nope': () => ({ status: 404, body: { title: 'Unidade não encontrada.', error_code: 'units.not_found' } }) })
    renderAt('/units/nope')
    expect(await screen.findByRole('alert')).toHaveTextContent('Unidade não encontrada.')
  })
})
