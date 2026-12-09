import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { session } from '../app/session'
import { fakeApi, me, renderAt, signIn } from '../test/server'

const dashboard = { units: 4, unitsWithoutResident: 3, residents: 1 }
const units = [
  { id: 'un1', part: '', block: '', number: '101', residents: [{ userId: 'u2', kind: 'Tenant' }] },
  { id: 'un2', part: '', block: '', number: '102', residents: [] },
]
const members = [
  { userId: 'u1', name: 'Paula Souza', email: 'paula@predio.com', role: 'Manager', phone: null },
  { userId: 'u2', name: 'Marina Dias', email: 'marina@predio.com', role: 'Resident', phone: '5551999990000' },
]

describe('login', () => {
  it('without a session any screen leads to login, and the code opens the screen asked for', async () => {
    const calls = fakeApi({
      'POST /auth/request-code': () => ({ status: 202 }),
      'POST /auth/verify-code': () => ({ body: { token: 'novo', expiresAt: new Date(Date.now() + 3_600_000).toISOString(), condoId: 'c1', role: 'Manager' } }),
      'GET /me': me('Manager'),
      'GET /units': units,
      'GET /members': members,
    })
    const user = userEvent.setup()
    renderAt('/units')

    await user.type(await screen.findByLabelText('E-mail'), 'paula@predio.com')
    await user.click(screen.getByRole('button', { name: 'Receber código' }))
    await user.type(await screen.findByLabelText('Código'), '123456')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(calls.find((c) => c.path === '/auth/verify-code')?.body).toEqual({ email: 'paula@predio.com', code: '123456' })
    expect(session.token()).toBe('novo')
    expect(await screen.findByRole('heading', { name: 'Unidades' })).toBeInTheDocument()
  })

  it('an invalid e-mail does not call the API and a wrong code shows the server message', async () => {
    const calls = fakeApi({
      'POST /auth/request-code': () => ({ status: 202 }),
      'POST /auth/verify-code': () => ({ status: 401, body: { title: 'Código inválido ou vencido. Peça um novo.', error_code: 'auth.invalid_code' } }),
    })
    const user = userEvent.setup()
    renderAt('/login')

    await user.type(await screen.findByLabelText('E-mail'), 'paula')
    await user.click(screen.getByRole('button', { name: 'Receber código' }))
    expect(await screen.findByText('Informe um e-mail válido.')).toBeInTheDocument()
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0)

    await user.clear(screen.getByLabelText('E-mail'))
    await user.type(screen.getByLabelText('E-mail'), 'paula@predio.com')
    await user.click(screen.getByRole('button', { name: 'Receber código' }))
    await user.type(await screen.findByLabelText('Código'), '000000')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Código inválido ou vencido. Peça um novo.')
    expect(session.token()).toBeNull()
  })
})

describe('home', () => {
  it('the manager sees the counts of the building and the own unit', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Manager', 'Dra. Paula Souza'),
      'GET /dashboard': dashboard,
      'GET /my/units': [{ id: 'un9', block: 'B', number: '502', kind: 'Owner' }],
    })
    renderAt('/')

    expect(await screen.findByRole('heading', { name: 'Olá, Dra. Paula' })).toBeInTheDocument()
    expect(await screen.findByText('Unidades sem ninguém vinculado')).toBeInTheDocument()
    expect(screen.getByText('3')).toBeInTheDocument()
    expect(await screen.findByText('B 502')).toBeInTheDocument()
    expect(screen.getByText('Proprietário')).toBeInTheDocument()
    expect(screen.getByText('Residencial Jacarandá')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Pessoas' })).toBeInTheDocument()
    expect(screen.queryByText('Comece pelas unidades')).not.toBeInTheDocument()
  })

  it('an empty building invites the manager to register the units', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Manager'), 'GET /dashboard': { units: 0, unitsWithoutResident: 0, residents: 0 }, 'GET /my/units': [] })
    renderAt('/')

    expect(await screen.findByText('Comece pelas unidades')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Cadastrar unidades' })).toHaveAttribute('href', '/units')
    expect(await screen.findByText('Você não está vinculado a uma unidade deste condomínio.')).toBeInTheDocument()
  })

  it('the resident sees only the own unit and never asks for the lists', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Resident', 'Marina Dias'), 'GET /my/units': [{ id: 'un1', part: '', block: '', number: '101', kind: 'Tenant' }] })
    renderAt('/')

    expect(await screen.findByText('101')).toBeInTheDocument()
    expect(screen.getByText('Inquilino')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Unidades' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Pessoas' })).not.toBeInTheDocument()
    expect(calls.map((c) => c.path).sort()).toEqual(['/building/notices', '/building/obligations', '/finance/statement', '/me', '/my/units', '/service/surveys', '/service/visits', '/tickets', '/tickets/summary'])
  })
})

describe('units', () => {
  it('lists units with the people of each one', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Counselor'), 'GET /units': units, 'GET /members': members })
    renderAt('/units')

    expect(await screen.findByText('2 unidades')).toBeInTheDocument()
    expect(await screen.findByText('Marina Dias')).toBeInTheDocument()
    expect(screen.getByText('· Inquilino')).toBeInTheDocument()
    expect(screen.getByText('Ninguém vinculado')).toBeInTheDocument()
    // The board member reads and changes nothing.
    expect(screen.queryByRole('button', { name: 'Adicionar unidades' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Vincular pessoa/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Tirar/ })).not.toBeInTheDocument()
  })

  it('creates units from a range and says how many were new', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Manager'), 'GET /units': [], 'GET /members': members,
      'POST /units': () => ({ body: { created: 3, alreadyExisting: 1 } }),
    })
    const user = userEvent.setup()
    renderAt('/units')

    await user.click(await screen.findByRole('button', { name: 'Adicionar unidades' }))
    await user.click(screen.getByRole('button', { name: 'Criar unidades' }))
    expect(await screen.findByText('Informe pelo menos um número de unidade.')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Bloco (opcional)'), 'a')
    await user.type(screen.getByLabelText('Números das unidades'), '101-103, loja 1')
    await user.click(screen.getByRole('button', { name: 'Criar unidades' }))

    expect(await screen.findByRole('status')).toHaveTextContent('3 unidades criadas. 1 já existia.')
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ part: '', block: 'a', numbers: ['101', '102', '103', 'LOJA 1'] })
    expect(screen.queryByLabelText('Números das unidades')).not.toBeInTheDocument()
  })

  it('links a person to a unit and removes one', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /units': units, 'GET /members': members,
      'PUT /units/un2/residents/u2': () => ({ status: 204 }),
      'DELETE /units/un1/residents/u2': () => ({ status: 204 }),
    })
    const user = userEvent.setup()
    renderAt('/units')

    await user.click(await screen.findByRole('button', { name: 'Vincular pessoa à unidade 102' }))
    expect(screen.getByRole('button', { name: 'Vincular' })).toBeDisabled()
    await user.selectOptions(screen.getByLabelText('Pessoa'), 'Marina Dias')
    await user.selectOptions(screen.getByLabelText('Relação com a unidade'), 'Mora na unidade')
    await user.click(screen.getByRole('button', { name: 'Vincular' }))
    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')).toMatchObject({ path: '/units/un2/residents/u2', body: { kind: 'Dweller' } }))

    await user.click(screen.getByRole('button', { name: 'Tirar Marina Dias da unidade 101' }))
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Sim, tirar' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'DELETE' && c.path === '/units/un1/residents/u2')).toBe(true))
  })

  it('shows the server message when the link fails and offers only people not yet in the unit', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Manager'), 'GET /units': units, 'GET /members': members,
      'PUT /units/un1/residents/u1': () => ({ status: 404, body: { title: 'Esta pessoa não está cadastrada no condomínio.', error_code: 'units.person_not_found' } }),
    })
    const user = userEvent.setup()
    renderAt('/units')

    await user.click(await screen.findByRole('button', { name: 'Vincular pessoa à unidade 101' }))
    expect(within(screen.getByLabelText('Pessoa')).getAllByRole('option').map((o) => o.textContent)).toEqual(['Escolha…', 'Paula Souza'])
    await user.selectOptions(screen.getByLabelText('Pessoa'), 'Paula Souza')
    await user.click(screen.getByRole('button', { name: 'Vincular' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Esta pessoa não está cadastrada no condomínio.')
    expect(screen.getByLabelText('Pessoa')).toBeInTheDocument()
  })
})

describe('people', () => {
  it('lists people with role and unit', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Counselor'), 'GET /units': units, 'GET /members': members })
    renderAt('/people')

    expect(await screen.findByText('2 pessoas')).toBeInTheDocument()
    const row = (await screen.findByText('Marina Dias')).closest('li')!
    expect(within(row).getByText('marina@predio.com')).toBeInTheDocument()
    expect(within(row).getByText('Morador')).toBeInTheDocument()
    expect(await within(row).findByText('101')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Adicionar pessoa' })).not.toBeInTheDocument()
  })

  it('registers a resident and links the unit in the same form', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /units': units, 'GET /members': members,
      'POST /members': () => ({ body: { userId: 'u3', role: 'Resident' } }),
      'PUT /units/un2/residents/u3': () => ({ status: 204 }),
    })
    const user = userEvent.setup()
    renderAt('/people')

    await user.click(await screen.findByRole('button', { name: 'Adicionar pessoa' }))
    // The team registers residents and board members, never another team member or manager.
    expect(within(screen.getByLabelText('Papel')).getAllByRole('option').map((o) => o.textContent)).toEqual(['Morador', 'Conselheiro'])
    await user.click(screen.getByRole('button', { name: 'Cadastrar' }))
    expect(await screen.findByText('Informe o nome.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'POST')).toBe(false)

    await user.type(screen.getByLabelText('Nome'), 'Jorge Lima')
    await user.type(screen.getByLabelText('E-mail'), 'jorge@predio.com')
    await user.selectOptions(await screen.findByLabelText('Unidade (opcional)'), '102')
    await user.selectOptions(screen.getByLabelText('Relação com a unidade'), 'Inquilino')
    await user.click(screen.getByRole('button', { name: 'Cadastrar' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Cadastro de Jorge Lima feito.')
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ name: 'Jorge Lima', email: 'jorge@predio.com', role: 'Resident' })
    expect(calls.find((c) => c.method === 'PUT')).toMatchObject({ path: '/units/un2/residents/u3', body: { kind: 'Tenant' } })
  })

  it('without a unit only the person is registered, and a refusal keeps the form open', async () => {
    signIn()
    let refuse = true
    const calls = fakeApi({
      'GET /me': me('Manager'), 'GET /units': units, 'GET /members': members,
      'POST /members': () => refuse
        ? { status: 403, body: { title: 'Só o síndico dá este papel.', error_code: 'members.role_not_allowed' } }
        : { body: { userId: 'u3', role: 'Staff' } },
    })
    const user = userEvent.setup()
    renderAt('/people')

    await user.click(await screen.findByRole('button', { name: 'Adicionar pessoa' }))
    await user.type(screen.getByLabelText('Nome'), 'Lia')
    await user.type(screen.getByLabelText('E-mail'), 'lia@predio.com')
    await user.selectOptions(screen.getByLabelText('Papel'), 'Equipe do síndico')
    await user.click(screen.getByRole('button', { name: 'Cadastrar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Só o síndico dá este papel.')
    expect(screen.getByLabelText('Nome')).toBeInTheDocument()

    refuse = false
    await user.click(screen.getByRole('button', { name: 'Cadastrar' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Cadastro de Lia feito.')
    expect(calls.filter((c) => c.method === 'PUT')).toHaveLength(0)
    expect(calls.filter((c) => c.method === 'POST').at(-1)?.body).toEqual({ name: 'Lia', email: 'lia@predio.com', role: 'Staff' })
  })
})
