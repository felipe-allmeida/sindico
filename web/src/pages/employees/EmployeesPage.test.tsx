import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { choose, fakeApi, me, optionsOf, renderAt, signIn } from '../../test/server'

const endpoint = '/members/employees'
const unit = { id: 'u1', number: '101', block: 'A', part: '', residents: [] }
const ana = {
  id: 'employee-1', name: 'Ana Dias', email: 'ana@predio.test', phone: '5551999990000',
  unitId: 'u1', jobFunction: 'Cleaning', showContact: true,
}

it('registers an employee from Management with an optional unit and contact visibility', async () => {
  signIn()
  const calls = fakeApi({
    'GET /me': me('Manager'), 'GET /members': [], 'GET /units': [unit],
    [`GET ${endpoint}`]: [], [`POST ${endpoint}`]: { id: 'employee-2' },
  })
  const user = userEvent.setup()
  renderAt('/employees')

  const management = (await screen.findByText('Gestão', { selector: 'nav span' })).parentElement!
  expect(within(management).getByRole('link', { name: 'Funcionários' })).toHaveAttribute('href', '/employees')
  await user.click(await screen.findByRole('button', { name: 'Adicionar funcionário' }))
  const name = await screen.findByLabelText('Nome')
  expect(screen.queryByLabelText('Papel')).not.toBeInTheDocument()
  expect(screen.queryByLabelText('Relação com a unidade')).not.toBeInTheDocument()
  await user.type(name, 'Caio Alves')
  await user.type(screen.getByLabelText('E-mail'), 'caio@predio.test')
  await user.type(screen.getByLabelText('Celular com WhatsApp (opcional)'), '(51) 98888-2222')
  await user.click(screen.getByRole('button', { name: 'Cadastrar' }))
  expect(await screen.findByText('Escolha uma opção.')).toBeInTheDocument()
  expect(calls.some((call) => call.method === 'POST')).toBe(false)

  expect((await optionsOf(user, 'Função')).map((option) => option.textContent)).toEqual(['Zelador', 'Limpeza', 'Porteiro'])
  await choose(user, 'Função', 'Porteiro')
  await choose(user, 'Unidade (opcional)', 'A 101')
  await user.click(screen.getByRole('checkbox', { name: 'Mostrar contato' }))
  await user.click(screen.getByRole('button', { name: 'Cadastrar' }))

  expect(await screen.findByText('Cadastro de Caio Alves feito.')).toBeInTheDocument()
  expect(calls.find((call) => call.method === 'POST')).toMatchObject({ path: endpoint, body: {
    name: 'Caio Alves', email: 'caio@predio.test', phone: '(51) 98888-2222', jobFunction: 'Doorman', unitId: 'u1', showContact: true,
  } })
})

it('edits the contact visibility and asks before removing the employee', async () => {
  signIn()
  let employees = [{ ...ana, phone: '12345678' }]
  const calls = fakeApi({
    'GET /me': me('Manager'), 'GET /members': [], 'GET /units': [unit],
    [`GET ${endpoint}`]: () => ({ body: employees }),
    [`PUT ${endpoint}/${ana.id}`]: () => { employees = [{ ...employees[0]!, showContact: false }]; return { status: 204 } },
    [`DELETE ${endpoint}/${ana.id}`]: () => { employees = []; return { status: 204 } },
  })
  const user = userEvent.setup()
  renderAt('/employees')

  await user.click(await screen.findByRole('button', { name: 'Corrigir Ana Dias' }))
  expect(screen.getByRole('checkbox', { name: 'Mostrar contato' })).toBeChecked()
  expect(screen.getByLabelText('Celular com WhatsApp (opcional)')).toHaveValue('+12345678')
  await user.click(screen.getByRole('checkbox', { name: 'Mostrar contato' }))
  await user.click(screen.getByRole('button', { name: 'Salvar' }))
  expect(await screen.findByText('Cadastro de Ana Dias atualizado.')).toBeInTheDocument()
  expect(calls.find((call) => call.method === 'PUT')).toMatchObject({ path: `${endpoint}/${ana.id}`, body: { showContact: false, phone: '+12345678' } })

  await user.click(screen.getByRole('button', { name: 'Fechar' }))
  await user.click(await screen.findByRole('button', { name: 'Corrigir Ana Dias' }))
  expect(screen.getByRole('checkbox', { name: 'Mostrar contato' })).not.toBeChecked()
  await user.click(screen.getByRole('button', { name: 'Remover funcionário' }))
  expect(calls.some((call) => call.method === 'DELETE')).toBe(false)
  await user.click(screen.getByRole('button', { name: 'Sim, remover' }))
  expect(await screen.findByText('Cadastro de Ana Dias removido.')).toBeInTheDocument()
  expect(screen.getByText('Nenhum funcionário cadastrado.')).toBeInTheDocument()
})

it('shows residents the directory and only the phone numbers returned for sharing', async () => {
  signIn()
  const calls = fakeApi({
    'GET /me': me('Resident'),
    [`GET ${endpoint}`]: [
      { id: ana.id, name: ana.name, jobFunction: ana.jobFunction, phone: ana.phone },
      { id: 'employee-2', name: 'Caio Alves', jobFunction: 'Doorman', phone: null },
    ],
  })
  const user = userEvent.setup()
  renderAt('/employees')

  const directory = within(await screen.findByRole('list', { name: 'Funcionários' }))
  expect(directory.getByText('Limpeza')).toBeInTheDocument()
  expect(directory.getByText('Porteiro')).toBeInTheDocument()
  expect(directory.getByText('(51) 99999-0000')).toBeInTheDocument()
  expect(directory.getByText('Caio Alves').closest('li')).toHaveTextContent(/^Caio AlvesPorteiro$/)
  expect(screen.queryByText(ana.email)).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Adicionar funcionário' })).not.toBeInTheDocument()
  expect(calls.some((call) => call.path === '/members' || call.path === '/units')).toBe(false)
  await user.type(screen.getByRole('searchbox', { name: 'Buscar por nome ou função' }), 'porteiro')
  expect(directory.queryByText('Ana Dias')).not.toBeInTheDocument()
  expect(directory.getByText('Caio Alves')).toBeInTheDocument()
})

it('a link with the search opens the employees already searched, and clearing it brings them all back', async () => {
  signIn()
  fakeApi({
    'GET /me': me('Resident'),
    [`GET ${endpoint}`]: [
      { id: ana.id, name: ana.name, jobFunction: ana.jobFunction, phone: null },
      { id: 'employee-2', name: 'Caio Alves', jobFunction: 'Doorman', phone: null },
    ],
  })
  const user = userEvent.setup()
  renderAt('/employees?q=porteiro')

  const directory = within(await screen.findByRole('list', { name: 'Funcionários' }))
  expect(screen.getByRole('searchbox', { name: 'Buscar por nome ou função' })).toHaveValue('porteiro')
  expect(directory.getByText('Caio Alves')).toBeInTheDocument()
  expect(directory.queryByText('Ana Dias')).not.toBeInTheDocument()

  await user.clear(screen.getByRole('searchbox', { name: 'Buscar por nome ou função' }))
  expect(await within(screen.getByRole('list', { name: 'Funcionários' })).findByText('Ana Dias')).toBeInTheDocument()
})

it('a link with a page opens that page of the employees', async () => {
  signIn()
  const many = Array.from({ length: 12 }, (_, i) => ({ id: `e${i}`, name: `Pessoa ${String(i + 1).padStart(2, '0')}`, jobFunction: 'Cleaning', phone: null }))
  fakeApi({ 'GET /me': me('Resident'), [`GET ${endpoint}`]: many })
  renderAt('/employees?page=2')

  const directory = within(await screen.findByRole('list', { name: 'Funcionários' }))
  expect(directory.getByText('Pessoa 12')).toBeInTheDocument()
  expect(directory.queryByText('Pessoa 01')).not.toBeInTheDocument()
})

it('lets the manager correct the existing management team accounts separately from the employee directory', async () => {
  signIn()
  const team = [{ userId: 'staff', name: 'Rui Alves', email: 'rui@predio.test', role: 'Staff', phone: null }]
  fakeApi({ 'GET /me': me('Manager'), 'GET /members': team, 'GET /units': [], [`GET ${endpoint}`]: [] })
  const user = userEvent.setup()
  renderAt('/employees')

  const accounts = within(await screen.findByRole('list', { name: 'Equipe do síndico' }))
  await user.click(accounts.getByRole('button', { name: /^Rui Alves/ }))
  await user.click(accounts.getByRole('button', { name: 'Corrigir Rui Alves' }))
  expect(screen.getByLabelText('E-mail para entrar')).toHaveValue('rui@predio.test')
})
