import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { choose, fakeApi, me, renderAt, signIn } from '../../test/server'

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
    expect(screen.queryByRole('button', { name: 'Adicionar pessoa' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Alterar|saiu da unidade/ })).not.toBeInTheDocument()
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

  it('adds a new person in one action: name, phone, e-mail and relation', async () => {
    signIn()
    let taken = true
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /units/un1': unit, 'GET /units/layout': layout, 'GET /members': members,
      'POST /units/un1/people': () => (taken
        ? { status: 409, body: { title: 'Outra pessoa do prédio já usa este telefone.', error_code: 'units.person_phone_taken' } }
        : { body: { userId: 'u9', added: true } }),
    })
    const user = userEvent.setup()
    renderAt('/units/un1')

    await user.click(await screen.findByRole('button', { name: 'Adicionar pessoa' }))
    await user.click(screen.getByRole('button', { name: 'Adicionar pessoa' }))
    expect(await screen.findByText('Informe o nome.')).toBeInTheDocument()
    expect(screen.getByText('Informe o e-mail.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'POST')).toBe(false)

    await user.type(screen.getByLabelText('Nome'), 'Caio Prado')
    await user.type(screen.getByLabelText('Celular com WhatsApp (opcional)'), '(51) 99999-0000')
    await user.type(screen.getByLabelText('E-mail'), 'caio@predio.test')
    await choose(user, 'Relação com a unidade', 'Inquilino')
    await user.click(screen.getByRole('button', { name: 'Adicionar pessoa' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Outra pessoa do prédio já usa este telefone.')

    taken = false
    await user.clear(screen.getByLabelText('Celular com WhatsApp (opcional)'))
    await user.click(screen.getByRole('button', { name: 'Adicionar pessoa' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Caio Prado foi cadastrado e está na unidade 101.')
    expect(calls.filter((c) => c.method === 'POST').map((c) => c.body)).toEqual([
      { name: 'Caio Prado', email: 'caio@predio.test', phone: '(51) 99999-0000', kind: 'Tenant' },
      { name: 'Caio Prado', email: 'caio@predio.test', kind: 'Tenant' },
    ])
    expect(screen.queryByRole('heading', { name: 'Adicionar pessoa à unidade 101' })).not.toBeInTheDocument()
  })

  it('offers who is already in the building while the name is typed, and a picked person is only linked', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Manager'), 'GET /units/un1': unit, 'GET /units/layout': layout, 'GET /members': members,
      'PUT /units/un1/residents/u3': () => ({ status: 204 }),
    })
    const user = userEvent.setup()
    renderAt('/units/un1')

    await user.click(await screen.findByRole('button', { name: 'Adicionar pessoa' }))
    await user.type(screen.getByLabelText('Nome'), 'm')
    expect(screen.queryByRole('group', { name: 'Já está no cadastro do prédio' })).not.toBeInTheDocument()
    // Who is already in the unit is not offered again, and accents do not matter.
    await user.type(screen.getByLabelText('Nome'), 'ari')
    expect(screen.queryByRole('group', { name: 'Já está no cadastro do prédio' })).not.toBeInTheDocument()
    await user.clear(screen.getByLabelText('Nome'))
    await user.type(screen.getByLabelText('Nome'), 'BRÚNO')
    await user.click(within(screen.getByRole('group', { name: 'Já está no cadastro do prédio' })).getByRole('button', { name: 'Bruno Reis · bruno@predio.test' }))

    expect(screen.queryByLabelText('E-mail')).not.toBeInTheDocument()
    await choose(user, 'Relação com a unidade', 'Mora na unidade')
    await user.click(screen.getByRole('button', { name: 'Adicionar pessoa' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Bruno Reis agora está na unidade 101.')
    expect(calls.find((c) => c.method === 'PUT')).toMatchObject({ path: '/units/un1/residents/u3', body: { kind: 'Dweller' } })
    expect(calls.some((c) => c.method === 'POST')).toBe(false)
  })

  it('an e-mail that was already registered says the person was only added to the unit', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Manager'), 'GET /units/un1': unit, 'GET /units/layout': layout, 'GET /members': members, 'POST /units/un1/people': { userId: 'u3', added: false } })
    const user = userEvent.setup()
    renderAt('/units/un1')

    await user.click(await screen.findByRole('button', { name: 'Adicionar pessoa' }))
    await user.type(screen.getByLabelText('Nome'), 'B. Reis')
    await user.type(screen.getByLabelText('E-mail'), 'bruno@predio.test')
    await user.click(screen.getByRole('button', { name: 'Adicionar pessoa' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Este e-mail já estava no cadastro, então a pessoa só foi adicionada à unidade 101.')
  })

  it('changes the phone, the e-mail and the relation of a person, sending only what changed, and never the name', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Manager'), 'GET /units/un1': unit, 'GET /units/layout': layout, 'GET /members': members,
      'POST /members': { userId: 'u2', role: 'Resident' }, 'PUT /members/u2/email': () => ({ status: 204 }), 'PUT /units/un1/residents/u2': () => ({ status: 204 }),
    })
    const user = userEvent.setup()
    renderAt('/units/un1')

    await user.click(await screen.findByRole('button', { name: 'Alterar Marina Dias' }))
    expect(screen.queryByLabelText('Nome')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Celular com WhatsApp (opcional)')).toHaveValue('(51) 99999-0000')
    expect(screen.getByLabelText('E-mail')).toHaveValue('marina@predio.test')
    await choose(user, 'Relação com a unidade', 'Proprietário')
    await user.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Os dados de Marina Dias foram alterados.')
    expect(calls.filter((c) => c.method !== 'GET').map((c) => [c.method, c.path, c.body])).toEqual([['PUT', '/units/un1/residents/u2', { kind: 'Owner' }]])

    await user.click(screen.getByRole('button', { name: 'Alterar Marina Dias' }))
    await user.clear(screen.getByLabelText('Celular com WhatsApp (opcional)'))
    await user.type(screen.getByLabelText('Celular com WhatsApp (opcional)'), '(51) 98888-1111')
    await user.clear(screen.getByLabelText('E-mail'))
    await user.type(screen.getByLabelText('E-mail'), 'marina.dias@predio.test')
    await user.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(calls.filter((c) => c.method !== 'GET').slice(1).map((c) => [c.method, c.path, c.body])).toEqual([
      ['POST', '/members', { name: 'Marina Dias', email: 'marina@predio.test', role: 'Resident', phone: '(51) 98888-1111' }],
      ['PUT', '/members/u2/email', { email: 'marina.dias@predio.test' }],
    ]))
  })

  it('"left the unit" says what happens before asking: who has no other unit loses the access and the bookings ahead', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /units/un1': unit, 'GET /units/layout': layout, 'GET /members': members,
      'GET /units/un1/residents/u2/exit': { access: 'Lost', bookings: 2 }, 'POST /units/un1/residents/u2/exit': { access: 'Lost', bookings: 2 },
    })
    const user = userEvent.setup()
    renderAt('/units/un1')

    expect(await screen.findByRole('button', { name: 'Marina Dias saiu da unidade 101' })).toHaveTextContent('Saiu da unidade')
    expect(calls.some((c) => c.path.endsWith('/exit'))).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Marina Dias saiu da unidade 101' }))
    const question = await screen.findByRole('group', { name: 'Marina Dias saiu da unidade 101' })
    expect(question).toHaveTextContent('Marina Dias não tem outra unidade no prédio e perde o acesso ao painel e à assistente. 2 reservas futuras são canceladas.')
    expect(calls.some((c) => c.method === 'POST')).toBe(false)

    await user.click(within(question).getByRole('button', { name: 'Voltar' }))
    expect(screen.queryByRole('group', { name: 'Marina Dias saiu da unidade 101' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Marina Dias saiu da unidade 101' }))
    await user.click(await screen.findByRole('button', { name: 'Sim, saiu da unidade' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Marina Dias saiu da unidade 101 e não tem mais acesso. 2 reservas foram canceladas.')
    expect(calls.filter((c) => c.method === 'POST').map((c) => c.path)).toEqual(['/units/un1/residents/u2/exit'])
  })

  it('"left the unit" keeps the access of who has another unit or a role in the building, and says why', async () => {
    signIn()
    let access = 'Role'
    fakeApi({
      'GET /me': me('Manager'), 'GET /units/un1': unit, 'GET /units/layout': layout, 'GET /members': members,
      'GET /units/un1/residents/u1/exit': { access: 'Role', bookings: 0 }, 'GET /units/un1/residents/u2/exit': () => ({ body: { access, bookings: 0 } }),
      'POST /units/un1/residents/u2/exit': () => ({ body: { access, bookings: 0 } }),
    })
    const user = userEvent.setup()
    renderAt('/units/un1')

    await user.click(await screen.findByRole('button', { name: 'Paula Souza saiu da unidade 101' }))
    expect(await screen.findByRole('group', { name: 'Paula Souza saiu da unidade 101' })).toHaveTextContent('Paula Souza continua com acesso, porque é síndico do prédio.')
    await user.click(screen.getByRole('button', { name: 'Voltar' }))

    access = 'OtherUnit'
    await user.click(screen.getByRole('button', { name: 'Marina Dias saiu da unidade 101' }))
    expect(await screen.findByRole('group', { name: 'Marina Dias saiu da unidade 101' })).toHaveTextContent('Marina Dias continua com acesso, porque tem outra unidade no prédio.')
    await user.click(screen.getByRole('button', { name: 'Sim, saiu da unidade' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Marina Dias saiu da unidade 101 e continua com acesso.')
  })

  it('a refusal to leave the unit is shown and nothing is said as done', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Staff'), 'GET /units/un1': unit, 'GET /units/layout': layout, 'GET /members': members,
      'GET /units/un1/residents/u2/exit': { access: 'Lost', bookings: 1 },
      'POST /units/un1/residents/u2/exit': () => ({ status: 403, body: { title: 'Só o síndico altera a gestão.', error_code: 'members.manager_only' } }),
    })
    const user = userEvent.setup()
    renderAt('/units/un1')

    await user.click(await screen.findByRole('button', { name: 'Marina Dias saiu da unidade 101' }))
    expect(await screen.findByRole('group', { name: 'Marina Dias saiu da unidade 101' })).toHaveTextContent('1 reserva futura é cancelada.')
    await user.click(screen.getByRole('button', { name: 'Sim, saiu da unidade' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Só o síndico altera a gestão.')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('a unit that does not exist says so', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Manager'), 'GET /units/layout': layout, 'GET /units/nope': () => ({ status: 404, body: { title: 'Unidade não encontrada.', error_code: 'units.not_found' } }) })
    renderAt('/units/nope')
    expect(await screen.findByRole('alert')).toHaveTextContent('Unidade não encontrada.')
  })
})
