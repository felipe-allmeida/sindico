import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { fakeApi, me, renderAt, signIn } from '../../test/server'
import { bondOf } from '../../components/features/people/PeopleCard'
import type { Member } from '../../api/types'

const members = [
  { userId: 'u1', name: 'Paula Souza', email: 'paula@predio.test', role: 'Manager', phone: null },
  { userId: 'u2', name: 'Marina Dias', email: 'marina@predio.test', role: 'Resident', phone: '5551999990000' },
]

function people(role: 'Manager' | 'Counselor', routes: Record<string, unknown> = {}) {
  signIn()
  return fakeApi({ 'GET /me': me(role), 'GET /members': members, 'GET /units': units, ...routes })
}

const units = [
  { id: 'un1', part: '', block: 'A', number: '101', residents: [{ userId: 'u2', kind: 'Owner' }] },
  { id: 'un2', part: '', block: 'B', number: '202', residents: [{ userId: 'u2', kind: 'Tenant' }] },
]

/** Opens a person in the list, by the line that starts with their name. */
const open = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
  // The person signed in may be one of them, so the line is looked for in the screen, not in the menu.
  const line = await within(await screen.findByRole('main')).findByRole('button', { name: new RegExp(`^${name}`) })
  await user.click(line)
  expect(line).toHaveAttribute('aria-expanded', 'true')
  return screen.getByRole('region', { name })
}

describe('phone of a person', () => {
  it('a phone shows one line per person, and opening one shows the e-mail and the phone the way people write it', async () => {
    people('Manager')
    const user = userEvent.setup()
    renderAt('/people')

    const lines = within(await screen.findByRole('list', { name: 'Pessoas' })).getAllByRole('button')
    expect(lines.map((line) => line.textContent)).toEqual([
      'Paula SouzaSíndico',
      'Marina DiasA 101, B 202 · Proprietário e Inquilino · (51) 99999-0000',
    ])
    expect(screen.queryByText('marina@predio.test')).not.toBeInTheDocument()

    const marina = await open(user, 'Marina Dias')
    expect(marina).toHaveTextContent('E-mail: marina@predio.test')
    expect(within(marina).getByText('(51) 99999-0000')).toBeInTheDocument()
    expect(lines[1]).toHaveAttribute('aria-controls', marina.id)

    const paula = await open(user, 'Paula Souza')
    expect(lines[1]).toHaveAttribute('aria-expanded', 'false')
    expect(within(paula).getByText('Sem celular')).toBeInTheDocument()
    expect(within(paula).getByRole('button', { name: 'Alterar o celular de Paula Souza' })).toHaveTextContent('Cadastrar celular')
    await user.click(within(screen.getByRole('main')).getByRole('button', { name: /^Paula Souza/ }))
    expect(screen.queryByRole('region', { name: 'Paula Souza' })).not.toBeInTheDocument()
  })

  it('the manager sets the phone of a person, and an invalid one does not reach the API', async () => {
    const calls = people('Manager', { 'POST /members': () => ({ body: { userId: 'u1', role: 'Manager' } }) })
    const user = userEvent.setup()
    renderAt('/people')

    await open(user, 'Paula Souza')
    await user.click(screen.getByRole('button', { name: 'Alterar o celular de Paula Souza' }))
    await user.type(screen.getByLabelText('Celular de Paula Souza'), '99999-0000')
    await user.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(await screen.findByText('Informe o celular com DDD, como (51) 99999-0000.')).toBeInTheDocument()
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0)

    await user.clear(screen.getByLabelText('Celular de Paula Souza'))
    await user.type(screen.getByLabelText('Celular de Paula Souza'), '(51) 98888-1111')
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByRole('button', { name: 'Alterar o celular de Paula Souza' })).toBeInTheDocument()
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual(
      { name: 'Paula Souza', email: 'paula@predio.test', role: 'Manager', phone: '(51) 98888-1111' })
  })

  it('saving an empty phone removes it, and a refusal of the server is shown', async () => {
    let refuse = true
    const calls = people('Manager', {
      'POST /members': () => refuse
        ? { status: 409, body: { title: 'Outra pessoa deste condomínio já tem este celular.', error_code: 'members.phone_taken' } }
        : { body: { userId: 'u2', role: 'Resident' } },
    })
    const user = userEvent.setup()
    renderAt('/people')

    await open(user, 'Marina Dias')
    await user.click(screen.getByRole('button', { name: 'Alterar o celular de Marina Dias' }))
    expect(screen.getByLabelText('Celular de Marina Dias')).toHaveValue('(51) 99999-0000')
    await user.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Outra pessoa deste condomínio já tem este celular.')

    refuse = false
    await user.clear(screen.getByLabelText('Celular de Marina Dias'))
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByRole('button', { name: 'Alterar o celular de Marina Dias' })).toBeInTheDocument()
    expect(calls.filter((c) => c.method === 'POST').at(-1)?.body).toEqual(
      { name: 'Marina Dias', email: 'marina@predio.test', role: 'Resident', phone: '' })
  })

  it('a new person can be registered with the phone', async () => {
    const calls = people('Manager', { 'POST /members': () => ({ body: { userId: 'u3', role: 'Resident' } }) })
    const user = userEvent.setup()
    renderAt('/people')

    await user.click(await screen.findByRole('button', { name: 'Adicionar pessoa' }))
    await user.type(screen.getByLabelText('Nome'), 'Jorge Lima')
    await user.type(screen.getByLabelText('E-mail'), 'jorge@predio.test')
    await user.type(screen.getByLabelText('Celular com WhatsApp (opcional)'), '51 97777-2222')
    await user.click(screen.getByRole('button', { name: 'Cadastrar' }))

    expect(await screen.findByText('Cadastro de Jorge Lima feito.')).toBeInTheDocument()
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual(
      { name: 'Jorge Lima', email: 'jorge@predio.test', role: 'Resident', phone: '51 97777-2222' })
  })

  it('a counselor reads the phones and cannot change them', async () => {
    people('Counselor')
    const user = userEvent.setup()
    renderAt('/people')

    expect(within(await open(user, 'Marina Dias')).getByText('(51) 99999-0000')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Alterar o celular/ })).not.toBeInTheDocument()
  })
})

describe('people on a wide screen', () => {
  const real = window.matchMedia
  afterEach(() => { window.matchMedia = real })

  it('a table with one line per person, the bond in a column, and the person opening under their line', async () => {
    window.matchMedia = (query: string) => ({ ...real(query), matches: query.includes('min-width') })
    people('Manager')
    const user = userEvent.setup()
    renderAt('/people')

    const table = await screen.findByRole('table', { name: 'Pessoas' })
    const rows = () => within(table).getAllByRole('row').map((row) => within(row).queryAllByRole('cell').map((cell) => cell.textContent))
    expect(within(table).getAllByRole('columnheader').map((header) => header.textContent)).toEqual(['Nome', 'Unidade', 'Vínculo', 'Celular'])
    expect(rows().slice(1)).toEqual([['', 'Síndico', 'Sem celular'], ['A 101, B 202', 'Proprietário e Inquilino', '(51) 99999-0000']])

    await open(user, 'Marina Dias')
    expect(rows()).toHaveLength(4)
    expect(within(within(table).getAllByRole('row')[3]!).getByRole('region', { name: 'Marina Dias' })).toHaveTextContent('E-mail: marina@predio.test')
    expect(within(table).getAllByRole('row')[3]!.querySelector('td')).toHaveAttribute('colspan', '4')

  })
})

describe('the bond of a person', () => {
  const person = (role: Member['role']): Member => ({ ...members[1]!, role })
  const unit = (kind: 'Owner' | 'Tenant' | 'Dweller') => ({ label: 'A 101', kind })

  it('is the place in the team, or how a resident holds their units, each way once', () => {
    expect(bondOf(person('Staff'), [unit('Owner')], 'e')).toBe('Equipe do síndico')
    expect(bondOf(person('Resident'), [], 'e')).toBe('Morador')
    expect(bondOf(person('Resident'), [unit('Tenant'), unit('Tenant')], 'e')).toBe('Inquilino')
    expect(bondOf(person('Resident'), [unit('Owner'), unit('Tenant'), unit('Dweller'), unit('Owner')], 'e')).toBe('Proprietário, Inquilino e Mora na unidade')
  })
})
