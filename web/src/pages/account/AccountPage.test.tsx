import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { fakeApi, me, renderAt, signIn } from '../../test/server'

const empty = { 'GET /me/devices': [], 'GET /tickets': [], 'GET /building/reservations': [], 'GET /building/obligations': { open: 0, overdue: 0, dueSoon: 0, items: [] } }

it('shows the data of the person, how they sign in and their building', async () => {
  signIn()
  fakeApi({ 'GET /me': { ...me('Manager'), phone: '5551999990000' }, ...empty })
  renderAt('/account')

  const data = await screen.findByRole('heading', { name: 'Dados pessoais' }).then((h) => h.closest('section')!)
  expect(within(data).getByText('paula@exemplo.test')).toBeInTheDocument()
  expect(within(data).getByText('(51) 99999-0000')).toBeInTheDocument()
  expect(within(screen.getByRole('heading', { name: 'Como eu entro' }).closest('section')!).getByText('Reconhece você pelo celular (51) 99999-0000.')).toBeInTheDocument()
  expect(within(screen.getByRole('heading', { name: 'Meus condomínios' }).closest('section')!).getByText('Residencial Jacarandá')).toBeInTheDocument()
})

it('changes the name and sends the phone along, since an empty one would remove it', async () => {
  const user = userEvent.setup()
  signIn()
  const calls = fakeApi({
    'GET /me': { ...me('Manager'), phone: '5551999990000' }, ...empty,
    'PUT /me': { name: 'Paula Souza Lima', email: 'paula@exemplo.test', phone: '5551999990000' },
  })
  renderAt('/account')

  await user.click(within(await screen.findByRole('heading', { name: 'Dados pessoais' }).then((h) => h.closest('section')!)).getByRole('button', { name: 'Editar' }))
  const name = screen.getByLabelText('Nome')
  await user.clear(name)
  await user.type(name, 'Paula Souza Lima')
  await user.click(screen.getByRole('button', { name: 'Salvar' }))

  expect(await screen.findByRole('button', { name: 'Editar' })).toBeInTheDocument()
  expect(calls.filter((call) => call.method === 'PUT' && call.path === '/me').map((call) => call.body)).toEqual([{ name: 'Paula Souza Lima', phone: '(51) 99999-0000' }])
})

it('asks for the name before saving', async () => {
  const user = userEvent.setup()
  signIn()
  const calls = fakeApi({ 'GET /me': me('Resident'), ...empty, 'PUT /me': {} })
  renderAt('/account')

  await user.click(within(await screen.findByRole('heading', { name: 'Dados pessoais' }).then((h) => h.closest('section')!)).getByRole('button', { name: 'Editar' }))
  await user.clear(screen.getByLabelText('Nome'))
  await user.click(screen.getByRole('button', { name: 'Salvar' }))

  expect(await screen.findByText('Informe o nome.')).toBeInTheDocument()
  expect(calls.filter((call) => call.method === 'PUT' && call.path === '/me').map((call) => call.body)).toEqual([])
})

it('shows the privacy policy, the terms and where to ask about personal data', async () => {
  signIn()
  fakeApi({ 'GET /me': me('Resident'), ...empty })
  renderAt('/account')

  const legal = await screen.findByRole('heading', { name: 'Privacidade e termos' }).then((h) => h.closest('section')!)
  expect(within(legal).getByRole('link', { name: 'Política de Privacidade' })).toHaveAttribute('href', '/privacidade')
  expect(within(legal).getByRole('link', { name: 'Termos de Serviço' })).toHaveAttribute('href', '/termos')
  expect(within(legal).getByText(/privacidade@pampadevs\.com/)).toBeInTheDocument()
})
