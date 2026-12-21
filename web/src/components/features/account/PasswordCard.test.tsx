import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { fakeApi, me, renderAt, signIn } from '../../../test/server'

const empty = { 'GET /tickets': [], 'GET /building/reservations': [], 'GET /building/obligations': { open: 0, overdue: 0, dueSoon: 0, items: [] } }

function account(hasPassword: boolean, routes: Record<string, unknown> = {}) {
  signIn()
  return fakeApi({ 'GET /me': { ...me('Resident'), hasPassword }, ...empty, ...routes })
}

const card = async () => (await screen.findByRole('heading', { name: 'Senha' })).closest('section')!
const sent = (calls: ReturnType<typeof fakeApi>) => calls.filter((c) => c.method === 'PUT' && c.path === '/me/password').map((c) => c.body)

describe('the password on My account', () => {
  it('is created without a current one by who has none yet, and asked for from then on', async () => {
    let created = false
    const calls = account(false, {
      'GET /me': () => ({ body: { ...me('Resident'), hasPassword: created } }),
      'PUT /me/password': () => { created = true; return { status: 204 } },
    })
    const user = userEvent.setup()
    renderAt('/account')

    const password = await card()
    expect(within(password).getByText('Você ainda não tem senha. Crie uma para entrar com seu e-mail e senha.')).toBeInTheDocument()
    expect(within(password).queryByLabelText('Senha atual')).not.toBeInTheDocument()
    expect(within(password).getByLabelText('Nova senha')).toHaveAttribute('autocomplete', 'new-password')
    expect(within(password).getByLabelText('Repita a senha')).toHaveAttribute('autocomplete', 'new-password')

    await user.type(within(password).getByLabelText('Nova senha'), ' segredo forte ')
    await user.type(within(password).getByLabelText('Repita a senha'), ' segredo forte ')
    await user.click(within(password).getByRole('button', { name: 'Salvar senha' }))

    expect(await within(password).findByRole('status')).toHaveTextContent('Senha salva')
    expect(sent(calls)).toEqual([{ password: ' segredo forte ' }])
    expect(await within(password).findByLabelText('Senha atual')).toHaveValue('')
    expect(within(password).getByLabelText('Nova senha')).toHaveValue('')
    expect(within(password).queryByText(/Você ainda não tem senha/)).not.toBeInTheDocument()
    expect(within(password).getByRole('status')).toHaveTextContent('Senha salva')
  })

  it('is changed with the current one by who has a password', async () => {
    const calls = account(true, { 'PUT /me/password': () => ({ status: 204 }) })
    const user = userEvent.setup()
    renderAt('/account')

    const password = await card()
    expect(within(password).queryByText(/Você ainda não tem senha/)).not.toBeInTheDocument()
    expect(within(password).getByLabelText('Senha atual')).toHaveAttribute('autocomplete', 'current-password')

    await user.type(within(password).getByLabelText('Senha atual'), 'segredo-velho')
    await user.type(within(password).getByLabelText('Nova senha'), 'segredo-novo')
    await user.type(within(password).getByLabelText('Repita a senha'), 'segredo-novo')
    await user.click(within(password).getByRole('button', { name: 'Salvar senha' }))

    expect(await within(password).findByRole('status')).toHaveTextContent('Senha salva')
    expect(sent(calls)).toEqual([{ current: 'segredo-velho', password: 'segredo-novo' }])
  })

  it('reloads only the person and the remembered devices after saving, not the rest of the screen', async () => {
    const calls = account(true, { 'PUT /me/password': () => ({ status: 204 }) })
    const reads = (me: boolean) => calls.filter((c) => c.method === 'GET' && ['/me', '/me/devices'].includes(c.path) === me).length
    const user = userEvent.setup()
    renderAt('/account')

    const password = await card()
    await user.type(within(password).getByLabelText('Senha atual'), 'segredo-velho')
    await user.type(within(password).getByLabelText('Nova senha'), 'segredo-novo')
    await user.type(within(password).getByLabelText('Repita a senha'), 'segredo-novo')
    const [person, others] = [reads(true), reads(false)]
    expect(others).toBeGreaterThan(0)
    await user.click(within(password).getByRole('button', { name: 'Salvar senha' }))

    expect(await within(password).findByRole('status')).toHaveTextContent('Senha salva')
    await waitFor(() => expect(reads(true)).toBeGreaterThan(person))
    expect(reads(false)).toBe(others)
  })

  it('shows the message of the server for a wrong current password', async () => {
    const calls = account(true, { 'PUT /me/password': () => ({ status: 409, body: { title: 'A senha atual está errada.', error_code: 'me.wrong_password' } }) })
    const user = userEvent.setup()
    renderAt('/account')

    const password = await card()
    await user.type(within(password).getByLabelText('Senha atual'), 'errada')
    await user.type(within(password).getByLabelText('Nova senha'), 'segredo-novo')
    await user.type(within(password).getByLabelText('Repita a senha'), 'segredo-novo')
    await user.click(within(password).getByRole('button', { name: 'Salvar senha' }))

    expect(await within(password).findByRole('alert')).toHaveTextContent('A senha atual está errada.')
    expect(within(password).queryByRole('status')).not.toBeInTheDocument()
    expect(sent(calls)).toHaveLength(1)
  })

  it('asks for the current password and two equal new ones before calling the server', async () => {
    const calls = account(true, { 'PUT /me/password': () => ({ status: 204 }) })
    const user = userEvent.setup()
    renderAt('/account')

    const password = await card()
    await user.type(within(password).getByLabelText('Nova senha'), 'segredo-novo')
    await user.type(within(password).getByLabelText('Repita a senha'), 'segredo-novo')
    await user.click(within(password).getByRole('button', { name: 'Salvar senha' }))
    expect(await within(password).findByText('Informe sua senha atual.')).toBeInTheDocument()

    await user.type(within(password).getByLabelText('Senha atual'), 'segredo-velho')
    await user.type(within(password).getByLabelText('Repita a senha'), '!')
    await user.click(within(password).getByRole('button', { name: 'Salvar senha' }))
    expect(await within(password).findByText('As senhas não são iguais.')).toBeInTheDocument()
    expect(sent(calls)).toEqual([])
  })
})
