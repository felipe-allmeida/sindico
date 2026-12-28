import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { session } from '../app/session/session'
import { choose, optionsOf, fakeApi, me, renderAt, signIn } from './server'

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
      'GET /auth/options': { googleClientId: null, emailCode: true, appleClientId: null, facebookAppId: null },
      'POST /auth/request-code': () => ({ status: 202 }),
      'POST /auth/verify-code': () => ({ body: { token: 'novo', expiresAt: new Date(Date.now() + 3_600_000).toISOString(), condoId: 'c1', role: 'Manager' } }),
      'GET /me': me('Manager'),
      'GET /units': units,
      'GET /members': members,
    })
    const user = userEvent.setup()
    renderAt('/units')

    await user.click(await screen.findByRole('button', { name: 'Receber um código por e-mail' }))
    await user.type(screen.getByLabelText('E-mail'), 'paula@predio.test')
    await user.click(screen.getByRole('button', { name: 'Receber código' }))
    await user.type(await screen.findByLabelText('Código'), '123456')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(calls.find((c) => c.path === '/auth/verify-code')?.body).toEqual({ email: 'paula@predio.test', code: '123456' })
    expect(session.token()).toBe('novo')
    expect(await screen.findByRole('heading', { name: 'Unidades' })).toBeInTheDocument()
  })

  it('an invalid e-mail does not call the API and a wrong code shows the server message', async () => {
    const calls = fakeApi({
      'GET /auth/options': { googleClientId: null, emailCode: true, appleClientId: null, facebookAppId: null },
      'POST /auth/request-code': () => ({ status: 202 }),
      'POST /auth/verify-code': () => ({ status: 401, body: { title: 'Código inválido ou vencido. Peça um novo.', error_code: 'auth.invalid_code' } }),
    })
    const user = userEvent.setup()
    renderAt('/login')

    await user.click(await screen.findByRole('button', { name: 'Receber um código por e-mail' }))
    await user.type(screen.getByLabelText('E-mail'), 'paula')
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
  it('the manager sees what waits for the team, with the units nobody is linked to', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Manager', 'Dra. Paula Souza'), 'GET /dashboard': dashboard, 'GET /tickets': [] })
    renderAt('/')

    expect(await screen.findByRole('heading', { level: 1, name: 'Início' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Início' }).nextElementSibling).toHaveTextContent(/^Residencial Jacarandá · \d/)
    const pending = await screen.findByRole('list', { name: 'Para resolver' })
    expect(await within(pending).findByText('3 unidades sem ninguém vinculado')).toBeInTheDocument()
    expect(within(pending).getByRole('link')).toHaveAttribute('href', '/units')
    expect(screen.queryByText('Comece pelas unidades')).not.toBeInTheDocument()
  })

  it('an empty building invites the manager to register the units', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Manager'), 'GET /dashboard': { units: 0, unitsWithoutResident: 0, residents: 0 }, 'GET /my/units': [] })
    renderAt('/')

    expect(await screen.findByRole('link', { name: 'Comece pelas unidades, Para cadastrar' })).toHaveAttribute('href', '/units')
  })

  it('the resident sees the own unit and never asks for the lists of the building', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Resident', 'Marina Dias'), 'GET /my/units': [{ id: 'un1', part: '', block: '', number: '101', kind: 'Tenant' }] })
    renderAt('/')

    expect(await screen.findByRole('heading', { level: 1, name: 'Olá, Marina' })).toBeInTheDocument()
    expect(await screen.findByText('Unidade 101 (Inquilino) · Residencial Jacarandá')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Unidades' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Pessoas' })).not.toBeInTheDocument()
    const asked = calls.map((c) => c.path.split('?')[0])
    for (const list of ['/dashboard', '/units', '/members', '/tickets/overview', '/conversations/summary', '/finance/panel', '/service/contract'])
      expect(asked).not.toContain(list)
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
    await choose(user, 'Pessoa', 'Marina Dias')
    await choose(user, 'Relação com a unidade', 'Mora na unidade')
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
    expect((await optionsOf(user, 'Pessoa')).map((o) => o.textContent)).toEqual(['Escolha…', 'Paula Souza'])
    await choose(user, 'Pessoa', 'Paula Souza')
    await user.click(screen.getByRole('button', { name: 'Vincular' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Esta pessoa não está cadastrada no condomínio.')
    expect(screen.getByLabelText('Pessoa')).toBeInTheDocument()
  })

  const many = Array.from({ length: 12 }, (_, i) => ({
    id: `m${i}`, part: '', block: 'A', number: String(101 + i), residents: i === 11 ? [{ userId: 'u2', kind: 'Tenant' }] : [],
  }))

  it('shows ten units at a time and finds one by the number or by the name of who is linked', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Counselor'), 'GET /units': many, 'GET /members': members })
    const user = userEvent.setup()
    renderAt('/units')

    expect(await screen.findByText('1–10 de 12')).toBeInTheDocument()
    const list = screen.getByRole('list', { name: 'Unidades' })
    expect(list.children).toHaveLength(10)
    expect(screen.queryByText('112')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Ir para a página 2' }))
    expect(screen.getByText('11–12 de 12')).toBeInTheDocument()
    expect(screen.getByText('112')).toBeInTheDocument()

    await user.type(screen.getByRole('searchbox', { name: 'Buscar por unidade ou nome' }), 'marina')
    expect(screen.getByRole('list', { name: 'Unidades' }).children).toHaveLength(1)
    expect(screen.getByText('112')).toBeInTheDocument()
    expect(screen.queryByText('1–10 de 12')).not.toBeInTheDocument()

    await user.clear(screen.getByRole('searchbox', { name: 'Buscar por unidade ou nome' }))
    await user.type(screen.getByRole('searchbox', { name: 'Buscar por unidade ou nome' }), '999')
    expect(screen.getByText('Nenhuma unidade encontrada. Confira o número ou o nome digitado.')).toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: 'Limpar a busca' }).at(-1)!)
    expect(screen.getByText('1–10 de 12')).toBeInTheDocument()
  })

  it('on a wide screen the units are a table', async () => {
    const phone = window.matchMedia
    window.matchMedia = (query: string) => ({ ...phone(query), matches: true })
    try {
      signIn()
      fakeApi({ 'GET /me': me('Manager'), 'GET /units': units, 'GET /members': members })
      renderAt('/units')

      const table = await screen.findByRole('table', { name: 'Unidades' })
      expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Unidade', 'Pessoas', ''])
      const row = within(table).getByRole('rowheader', { name: '101' }).closest('tr')!
      expect(within(row).getByText('Marina Dias')).toBeInTheDocument()
      expect(within(row).getByRole('button', { name: 'Vincular pessoa à unidade 101' })).toBeInTheDocument()
    } finally {
      window.matchMedia = phone
    }
  })
})

describe('people', () => {
  it('lists people with their units and bond, the e-mail inside the person', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Counselor'), 'GET /units': units, 'GET /members': members })
    renderAt('/people')

    expect(await screen.findByText('2 pessoas')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Pessoas' })).toHaveAttribute('href', '/people')
    const line = await within(screen.getByRole('list', { name: 'Pessoas' })).findByRole('button', { name: /^Marina Dias101 · Inquilino/ })
    expect(screen.queryByText('marina@predio.com')).not.toBeInTheDocument()
    await userEvent.setup().click(line)
    expect(screen.getByRole('region', { name: 'Marina Dias' })).toHaveTextContent('marina@predio.com')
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
    expect((await optionsOf(user, 'Papel')).map((o) => o.textContent)).toEqual(['Morador', 'Conselheiro'])
    await user.click(screen.getByRole('button', { name: 'Cadastrar' }))
    expect(await screen.findByText('Informe o nome.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'POST')).toBe(false)

    await user.type(screen.getByLabelText('Nome'), 'Jorge Lima')
    await user.type(screen.getByLabelText('E-mail'), 'jorge@predio.com')
    await choose(user, 'Unidade (opcional)', /102/)
    await choose(user, 'Relação com a unidade', 'Inquilino')
    await user.click(screen.getByRole('button', { name: 'Cadastrar' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Cadastro de Jorge Lima feito.')
    // Back on the list: the person signs in with the e-mail, so there is no link to hand out.
    expect(screen.getByRole('heading', { name: 'Pessoas', level: 1 })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Gerar link de acesso' })).not.toBeInTheDocument()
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
        : { body: { userId: 'u3', role: 'DeputyManager' } },
    })
    const user = userEvent.setup()
    renderAt('/people')

    await user.click(await screen.findByRole('button', { name: 'Adicionar pessoa' }))
    await user.type(screen.getByLabelText('Nome'), 'Lia')
    await user.type(screen.getByLabelText('E-mail'), 'lia@predio.com')
    await choose(user, 'Papel', 'Subsíndico')
    await user.click(screen.getByRole('button', { name: 'Cadastrar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Só o síndico dá este papel.')
    expect(screen.getByLabelText('Nome')).toBeInTheDocument()

    refuse = false
    await user.click(screen.getByRole('button', { name: 'Cadastrar' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Cadastro de Lia feito.')
    expect(calls.filter((c) => c.method === 'PUT')).toHaveLength(0)
    expect(calls.filter((c) => c.method === 'POST').at(-1)?.body).toEqual({ name: 'Lia', email: 'lia@predio.com', role: 'DeputyManager' })
  })

  it('the form takes the screen, says how the person gets in and goes back to the list', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Manager'), 'GET /units': units, 'GET /members': members })
    const user = userEvent.setup()
    renderAt('/people')

    await user.click(await screen.findByRole('button', { name: 'Adicionar pessoa' }))
    expect(screen.getByRole('heading', { name: 'Adicionar pessoa', level: 1 })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Como a pessoa entra' })).toBeInTheDocument()
    expect(screen.getByText('Cada pessoa entra com este e-mail, com a senha que cria em Minha conta. Moradores não veem esta lista.')).toBeInTheDocument()
    expect(screen.queryByText('Marina Dias')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Voltar às pessoas' }))
    expect(await screen.findByText('Marina Dias')).toBeInTheDocument()
  })

  it('shows ten people at a time and finds one by the name or the unit', async () => {
    signIn()
    const crowd = Array.from({ length: 13 }, (_, i) => ({ userId: `p${i}`, name: `Pessoa ${String(i + 1).padStart(2, '0')}`, email: `p${i}@predio.com`, role: 'Resident', phone: null }))
    fakeApi({ 'GET /me': me('Counselor'), 'GET /units': units, 'GET /members': [...crowd, members[1]] })
    const user = userEvent.setup()
    renderAt('/people')

    expect(await screen.findByText('1–10 de 14')).toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: 'Pessoas' })).getAllByRole('listitem')).toHaveLength(10)
    await user.click(screen.getByRole('button', { name: 'Ir para a página 2' }))
    expect(screen.getByText('11–14 de 14')).toBeInTheDocument()
    expect(screen.getByText('Marina Dias')).toBeInTheDocument()

    // The unit is found too, and the search goes back to the first page.
    await user.type(screen.getByRole('searchbox', { name: 'Buscar por nome ou unidade' }), '101')
    expect(within(screen.getByRole('list', { name: 'Pessoas' })).getAllByRole('listitem')).toHaveLength(1)
    expect(screen.getByText('Marina Dias')).toBeInTheDocument()

    await user.clear(screen.getByRole('searchbox', { name: 'Buscar por nome ou unidade' }))
    await user.type(screen.getByRole('searchbox', { name: 'Buscar por nome ou unidade' }), 'ninguem')
    expect(screen.getByText('Ninguém encontrado. Confira o nome ou a unidade digitada.')).toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: 'Limpar a busca' }).at(-1)!)
    expect(screen.getByText('1–10 de 14')).toBeInTheDocument()
  })

  it('on a wide screen the people are a table', async () => {
    const user = userEvent.setup()
    const phone = window.matchMedia
    window.matchMedia = (query: string) => ({ ...phone(query), matches: true })
    try {
      signIn()
      fakeApi({ 'GET /me': me('Manager'), 'GET /units': units, 'GET /members': members })
      renderAt('/people')

      const table = await screen.findByRole('table', { name: 'Pessoas' })
      expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Nome', 'Unidade', 'Vínculo', 'Celular'])
      const row = within(table).getByRole('rowheader', { name: /Marina Dias/ }).closest('tr')!
      expect(await within(row).findByText('101')).toBeInTheDocument()
      expect(within(row).getByText('(51) 99999-0000')).toBeInTheDocument()
      await user.click(within(table).getByRole('button', { name: /^Paula Souza/ }))
      expect(within(screen.getByRole('region', { name: 'Paula Souza' })).queryByRole('button', { name: /Corrigir/ })).not.toBeInTheDocument()
      await user.click(within(row).getByRole('button', { name: /^Marina Dias/ }))
      expect(within(screen.getByRole('region', { name: 'Marina Dias' })).getByRole('button', { name: 'Corrigir Marina Dias' })).toBeInTheDocument()
      // The person asks for their own link at the sign-in, so the team has no link to hand out.
      expect(screen.queryByRole('button', { name: /Mais ações de/ })).not.toBeInTheDocument()
      expect(screen.queryByText(/link de acesso/i)).not.toBeInTheDocument()
    } finally {
      window.matchMedia = phone
    }
  })
})
