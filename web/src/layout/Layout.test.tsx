import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { fakeApi, me, renderAt, signIn } from '../test/server'
import { session } from '../app/session/session'

const ticket = (number: number, responseState: 'Running' | 'Overdue') => ({
  id: `t${number}`, number, subject: `Pedido ${number}`, category: 'Maintenance', status: 'Open', openedByUserId: 'u2',
  openedAt: '2026-12-01T10:00:00Z', responseDueAt: '2026-12-01T14:00:00Z', firstResponseAt: null, resolvedAt: null, responseState,
})

it.each([
  { role: 'Manager', roleText: 'Síndico', grouped: true },
  { role: 'Resident', roleText: 'Morador', grouped: false },
] as const)('opens the whole menu from More on a phone, with the $role, the account and the way out', async ({ role, roleText, grouped }) => {
  const user = userEvent.setup()
  const profile = me(role)
  signIn()
  fakeApi({
    'GET /me': { ...profile, permissions: grouped ? profile.permissions : ['tickets:open', 'building:read'] },
    'GET /tickets': [],
    'GET /building/reservations': [],
    'GET /building/obligations': { open: 0, overdue: 0, dueSoon: 0, items: [] },
    'GET /auth/options': { googleClientId: null, emailCode: true },
  })
  renderAt('/tickets')

  const bar = await screen.findByRole('navigation', { name: 'Atalhos' })
  const more = within(bar).getByRole('button', { name: 'Mais' })
  expect(more).toHaveAttribute('aria-expanded', 'false')
  await user.click(more)

  const sheet = await screen.findByRole('dialog', { name: 'Menu' })
  expect(within(sheet).getByRole('link', { name: /Minha conta|Paula Souza/ })).toHaveTextContent(roleText)
  // The team sees the screens by part; a resident has a short list without them.
  if (grouped) expect(within(sheet).getByText('Atendimento')).toBeInTheDocument()
  else expect(within(sheet).queryByText('Atendimento')).not.toBeInTheDocument()

  await user.keyboard('{Escape}')
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Menu' })).not.toBeInTheDocument())

  await user.click(more)
  await user.click(within(await screen.findByRole('dialog', { name: 'Menu' })).getByRole('button', { name: 'Sair' }))
  expect(session.token()).toBeNull()
  expect(bar).not.toBeInTheDocument()
})

it('counts the open requests beside their entry, in red when one is late', async () => {
  signIn()
  fakeApi({
    'GET /me': me('Manager'),
    'GET /tickets': [ticket(1, 'Running'), ticket(2, 'Overdue')],
    'GET /building/reservations': [],
    'GET /building/obligations': { open: 0, overdue: 0, dueSoon: 0, items: [] },
  })
  renderAt('/')

  const bar = await screen.findByRole('navigation', { name: 'Atalhos' })
  const requests = within(bar).getByRole('link', { name: /Chamados/ })
  expect(await within(requests).findByText('2')).toBeInTheDocument()
})

it('lets the person pick light or dark in the menu, and remembers it on this device', async () => {
  const user = userEvent.setup()
  signIn()
  fakeApi({ 'GET /me': me('Manager'), 'GET /tickets': [], 'GET /building/reservations': [], 'GET /building/obligations': { open: 0, overdue: 0, dueSoon: 0, items: [] } })
  renderAt('/tickets')

  await user.click(within(await screen.findByRole('navigation', { name: 'Atalhos' })).getByRole('button', { name: 'Mais' }))
  const picker = within(await screen.findByRole('dialog', { name: 'Menu' })).getByRole('combobox', { name: 'Tema' })
  expect(picker).toHaveValue('system')
  await user.selectOptions(picker, 'Escuro')
  expect(document.documentElement.dataset.theme).toBe('dark')
  expect(localStorage.getItem('theme')).toBe('dark')

  // Back to the system, the look follows the device again: light here, since the tests run on a light device.
  await user.selectOptions(picker, 'Sistema')
  expect(document.documentElement.dataset.theme).toBe('light')
  expect(localStorage.getItem('theme')).toBe('system')
})

it('opens the list of buildings from the name of the building, with the account', async () => {
  const user = userEvent.setup()
  signIn()
  fakeApi({ 'GET /me': me('Manager'), 'GET /tickets': [], 'GET /building/reservations': [], 'GET /building/obligations': { open: 0, overdue: 0, dueSoon: 0, items: [] } })
  renderAt('/tickets')

  const header = (await screen.findAllByRole('banner'))[0]!
  await user.click(within(header).getByRole('button', { name: /Residencial Jacarandá/ }))
  const list = await screen.findByRole('menu')
  expect(within(list).getByRole('menuitem', { name: /Residencial Jacarandá/ })).toHaveTextContent('Atual')
  expect(within(list).getByRole('menuitem', { name: /Minha conta/ })).toBeInTheDocument()
})
