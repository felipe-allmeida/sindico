import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { fakeApi, me, renderAt, signIn } from '../../test/server'

const units = [
  { id: 'un1', part: '', block: 'A', number: '1O1', residents: [{ userId: 'u2', kind: 'Tenant' }] },
  { id: 'un2', part: '', block: '', number: '102', residents: [] },
]
const members = [
  { userId: 'u1', name: 'Paula Souza', email: 'paula@predio.test', role: 'Manager', phone: null },
  { userId: 'u2', name: 'Marina Dias', email: 'marina@predio.test', role: 'Resident', phone: null },
]

function unitsScreen(role: 'Manager' | 'Counselor', routes: Record<string, unknown> = {}) {
  signIn()
  return fakeApi({ 'GET /me': me(role), 'GET /units': units, 'GET /members': members, ...routes })
}

describe('the search and the page in the address', () => {
  it('a link with the search opens the units already searched, and clearing it brings them all back', async () => {
    unitsScreen('Manager')
    const user = userEvent.setup()
    renderAt('/units?q=102')

    expect(await screen.findByRole('button', { name: 'Corrigir a unidade 102' })).toBeInTheDocument()
    expect(screen.getByRole('searchbox', { name: 'Buscar por unidade ou nome' })).toHaveValue('102')
    expect(screen.queryByRole('button', { name: 'Corrigir a unidade A 1O1' })).not.toBeInTheDocument()

    await user.clear(screen.getByRole('searchbox', { name: 'Buscar por unidade ou nome' }))
    expect(screen.getByRole('button', { name: 'Corrigir a unidade A 1O1' })).toBeInTheDocument()
  })

  it('a link with a page opens that page of the units', async () => {
    signIn()
    const many = Array.from({ length: 12 }, (_, i) => ({ id: `u${i}`, part: '', block: '', number: String(101 + i), residents: [] }))
    fakeApi({ 'GET /me': me('Manager'), 'GET /units': many, 'GET /members': members })
    renderAt('/units?page=2')

    expect(await screen.findByRole('button', { name: 'Corrigir a unidade 112' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Corrigir a unidade 101' })).not.toBeInTheDocument()
  })
})

describe('correcting a unit', () => {
  it('the team corrects the block and the number, and the screen says it', async () => {
    const calls = unitsScreen('Manager', { 'PUT /units/un1': () => ({ status: 204 }) })
    const user = userEvent.setup()
    renderAt('/units')

    await user.click(await screen.findByRole('button', { name: 'Corrigir a unidade A 1O1' }))
    expect(screen.getByLabelText('Bloco (opcional)')).toHaveValue('A')
    await user.clear(screen.getByLabelText('Número'))
    await user.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(await screen.findByText('Informe o número da unidade.')).toBeInTheDocument()
    expect(calls.filter((c) => c.method === 'PUT')).toHaveLength(0)

    await user.type(screen.getByLabelText('Número'), ' 101 ')
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByText('A unidade A 101 foi corrigida.')).toBeInTheDocument()
    expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ part: '', block: 'A', number: '101' })
    expect(screen.queryByLabelText('Número')).not.toBeInTheDocument()
  })

  it('deleting asks once more in place, and a unit with history shows why it stays', async () => {
    const calls = unitsScreen('Manager', {
      'DELETE /units/un1': () => ({ status: 409, body: { title: 'Esta unidade tem chamados, reservas, votos ou pagamentos e por isso fica.', error_code: 'units.has_history' } }),
      'DELETE /units/un2': () => ({ status: 204 }),
    })
    const user = userEvent.setup()
    renderAt('/units')

    await user.click(await screen.findByRole('button', { name: 'Corrigir a unidade A 1O1' }))
    await user.click(screen.getByRole('button', { name: 'Apagar a unidade A 1O1' }))
    expect(screen.getByText('As pessoas ligadas a ela continuam no prédio.')).toBeInTheDocument()
    expect(calls.filter((c) => c.method === 'DELETE')).toHaveLength(0)
    await user.click(screen.getByRole('button', { name: 'Sim, apagar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Esta unidade tem chamados, reservas, votos ou pagamentos e por isso fica.')

    await user.click(screen.getByRole('button', { name: 'Corrigir a unidade 102' }))
    await user.click(screen.getByRole('button', { name: 'Apagar a unidade 102' }))
    await user.click(screen.getByRole('button', { name: 'Sim, apagar' }))

    expect(await screen.findByText('A unidade 102 foi apagada.')).toBeInTheDocument()
    expect(calls.filter((c) => c.method === 'DELETE').map((c) => c.path)).toEqual(['/units/un1', '/units/un2'])
  })

  it('the way back keeps the unit, and a counselor sees no correction', async () => {
    const calls = unitsScreen('Manager')
    const user = userEvent.setup()
    const { unmount } = renderAt('/units')

    await user.click(await screen.findByRole('button', { name: 'Corrigir a unidade 102' }))
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByLabelText('Número')).not.toBeInTheDocument()
    expect(calls.filter((c) => c.method !== 'GET')).toHaveLength(0)
    unmount()

    unitsScreen('Counselor')
    renderAt('/units')
    expect(await screen.findByText('1O1')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Corrigir/ })).not.toBeInTheDocument()
  })
})
