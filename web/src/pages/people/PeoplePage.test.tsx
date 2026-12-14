import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { fakeApi, me, renderAt, signIn } from '../../test/server'

const members = [
  { userId: 'u1', name: 'Paula Souza', email: 'paula@predio.test', role: 'Manager', phone: null },
  { userId: 'u2', name: 'Marina Dias', email: 'marina@predio.test', role: 'Resident', phone: '5551999990000' },
]

function people(role: 'Manager' | 'Counselor', routes: Record<string, unknown> = {}) {
  signIn()
  return fakeApi({ 'GET /me': me(role), 'GET /members': members, 'GET /units': [], ...routes })
}

describe('phone of a person', () => {
  it('the list shows the phone the way people write it, and who has none', async () => {
    people('Manager')
    renderAt('/people')

    const marina = (await screen.findByRole('button', { name: 'Alterar o celular de Marina Dias' })).closest('li')!
    const paula = screen.getByRole('button', { name: 'Alterar o celular de Paula Souza' }).closest('li')!
    expect(within(marina).getByText('(51) 99999-0000')).toBeInTheDocument()
    expect(within(paula).getByText('Sem celular')).toBeInTheDocument()
    expect(within(paula).getByRole('button', { name: 'Alterar o celular de Paula Souza' })).toHaveTextContent('Cadastrar celular')
  })

  it('the manager sets the phone of a person, and an invalid one does not reach the API', async () => {
    const calls = people('Manager', { 'POST /members': () => ({ body: { userId: 'u1', role: 'Manager' } }) })
    const user = userEvent.setup()
    renderAt('/people')

    await user.click(await screen.findByRole('button', { name: 'Alterar o celular de Paula Souza' }))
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

    await user.click(await screen.findByRole('button', { name: 'Alterar o celular de Marina Dias' }))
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
    renderAt('/people')

    expect(await screen.findByText('(51) 99999-0000')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Alterar o celular/ })).not.toBeInTheDocument()
  })
})
