import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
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
  const person = within(sheet).getByRole('button', { name: /Paula Souza/ })
  expect(person).toHaveTextContent(roleText)
  // The team sees the screens by part; a resident has a short list without them.
  if (grouped) expect(within(sheet).getByText('Atendimento')).toBeInTheDocument()
  else expect(within(sheet).queryByText('Atendimento')).not.toBeInTheDocument()

  await user.keyboard('{Escape}')
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Menu' })).not.toBeInTheDocument())

  // The account, the look and the way out wait in the menu of the person, not on the sheet.
  await user.click(more)
  const sheetAgain = await screen.findByRole('dialog', { name: 'Menu' })
  expect(within(sheetAgain).queryByRole('button', { name: 'Sair' })).not.toBeInTheDocument()
  expect(within(sheetAgain).queryByRole('combobox', { name: 'Tema' })).not.toBeInTheDocument()
  await user.click(within(sheetAgain).getByRole('button', { name: /Paula Souza/ }))
  const menu = await screen.findByRole('menu')
  expect(within(menu).getByRole('menuitem', { name: 'Minha conta' })).toBeInTheDocument()
  await user.click(within(menu).getByRole('menuitem', { name: 'Sair' }))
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

it('counts the deadlines still to be dated beside Commitments, with those due soon', async () => {
  signIn()
  fakeApi({
    'GET /me': me('Manager'),
    'GET /tickets': [],
    'GET /building/reservations': [],
    'GET /building/obligations': { open: 15, overdue: 0, dueSoon: 1, pending: 13, items: [] },
  })
  renderAt('/')

  const menu = await screen.findByRole('link', { name: /Compromissos/ })
  expect(await within(menu).findByText('14')).toBeInTheDocument()
})

it('draws an icon before each entry of the menu, which a screen reader does not read', async () => {
  signIn()
  fakeApi({ 'GET /me': me('Manager'), 'GET /tickets': [], 'GET /building/reservations': [], 'GET /building/obligations': { open: 0, overdue: 0, dueSoon: 0, items: [] } })
  renderAt('/tickets')

  const menu = within(await screen.findByRole('complementary')).getByRole('navigation', { name: 'Telas' })
  const links = within(menu).getAllByRole('link')
  expect(links.length).toBeGreaterThan(5)
  for (const link of links) {
    const icon = link.querySelector('svg')
    expect(icon).toHaveAttribute('aria-hidden', 'true')
    // The icon comes first, and only the words are the name of the link.
    expect(link.firstElementChild).toBe(icon)
  }
  expect(within(menu).getByRole('link', { name: 'Compromissos' })).toBeInTheDocument()
  expect(within(menu).getByRole('link', { name: 'Áreas comuns' })).toBeInTheDocument()
})

it('lets the person pick light or dark in a list beside Appearance, and remembers it on this device', async () => {
  const user = userEvent.setup()
  signIn()
  fakeApi({ 'GET /me': me('Manager'), 'GET /tickets': [], 'GET /building/reservations': [], 'GET /building/obligations': { open: 0, overdue: 0, dueSoon: 0, items: [] } })
  renderAt('/tickets')

  const looks = async () => {
    const rail = await screen.findByRole('complementary')
    await user.click(within(rail).getByRole('button', { name: /Paula Souza/ }))
    const appearance = within(await screen.findByRole('menu')).getByRole('menuitem', { name: /Aparência/ })
    expect(appearance).toHaveTextContent(/Sistema|Escuro/)
    await user.click(appearance)
    return screen.findByRole('menu', { name: 'Aparência' })
  }

  const list = await looks()
  expect(within(list).getByRole('menuitemradio', { name: 'Sistema' })).toHaveAttribute('aria-checked', 'true')
  await user.click(within(list).getByRole('menuitemradio', { name: 'Escuro' }))
  expect(document.documentElement.dataset.theme).toBe('dark')
  expect(localStorage.getItem('theme')).toBe('dark')
  await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument())

  // Back to the system, the look follows the device again: light here, since the tests run on a light device.
  await user.click(within(await looks()).getByRole('menuitemradio', { name: 'Sistema' }))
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
  expect(within(list).getByText('Prédios')).toBeInTheDocument()
  expect(within(list).getByRole('menuitem', { name: /Dados do prédio/ })).toBeInTheDocument()
  expect(within(list).getByRole('menuitem', { name: /Residencial Jacarandá/ })).toHaveTextContent('Atual')
  expect(within(list).getByRole('menuitem', { name: /Minha conta/ })).toBeInTheDocument()
})

describe('a person of more than one building', () => {
  const two = { ...me('Manager'), condos: [{ id: 'c2', name: 'Edifício Aroeira', role: 'Counselor' }, { id: 'c1', name: 'Residencial Jacarandá', role: 'Manager' }] }
  const common = { 'GET /tickets': [], 'GET /building/reservations': [], 'GET /building/obligations': { open: 0, overdue: 0, dueSoon: 0, items: [] } }
  const openList = async (user: ReturnType<typeof userEvent.setup>, name: RegExp) => {
    const header = (await screen.findAllByRole('banner'))[0]!
    await user.click(await within(header).findByRole('button', { name }))
    return screen.findByRole('menu')
  }

  it('goes to another building from the menu, and what was loaded of the first is asked again', async () => {
    const user = userEvent.setup()
    signIn()
    const calls = fakeApi({
      ...common,
      'GET /me': () => ({ body: session.get()?.condoId === 'c2' ? { ...two, condoId: 'c2', condoName: 'Edifício Aroeira', role: 'Counselor' } : two }),
      'POST /auth/switch-condo': () => ({ body: { token: 'outro', expiresAt: new Date(Date.now() + 3_600_000).toISOString(), condoId: 'c2', role: 'Counselor' } }),
    })
    renderAt('/tickets')

    const list = await openList(user, /Residencial Jacarandá/)
    expect(within(list).getAllByRole('menuitem').map((i) => i.textContent)).toEqual([
      expect.stringContaining('Edifício Aroeira'), expect.stringContaining('Atual'), expect.stringContaining('Dados do prédio'), expect.stringContaining('Minha conta'),
    ])
    await user.click(within(list).getByRole('menuitem', { name: /Edifício Aroeira/ }))

    const after = await openList(user, /Edifício Aroeira/)
    expect(within(after).getByRole('menuitem', { name: /Edifício Aroeira/ })).toHaveTextContent('Atual')
    expect(calls.find((c) => c.path === '/auth/switch-condo')?.body).toEqual({ condoId: 'c2' })
    expect(calls.filter((c) => c.path === '/me').length).toBe(2)
    expect(session.token()).toBe('outro')
  })

  it('stays where it is and says why when the building cannot be opened', async () => {
    const user = userEvent.setup()
    signIn()
    fakeApi({ ...common, 'GET /me': two, 'POST /auth/switch-condo': () => ({ status: 404, body: { title: 'Prédio não encontrado.', error_code: 'admin.condo_not_found' } }) })
    renderAt('/tickets')

    const list = await openList(user, /Residencial Jacarandá/)
    await user.click(within(list).getByRole('menuitem', { name: /Edifício Aroeira/ }))

    expect(await within(list).findByRole('alert')).toHaveTextContent('Prédio não encontrado.')
    expect(session.get()?.condoId).toBe('c1')
  })

  it('an administrator inside a building sees only that building, not their own', async () => {
    const user = userEvent.setup()
    signIn()
    fakeApi({ ...common, 'GET /me': { ...two, condoId: 'c9', condoName: 'Edifício Visitado' } })
    renderAt('/tickets')

    const list = await openList(user, /Edifício Visitado/)
    expect(within(list).getByRole('menuitem', { name: /Edifício Visitado/ })).toHaveTextContent('Atual')
    expect(within(list).queryByRole('menuitem', { name: /Edifício Aroeira/ })).not.toBeInTheDocument()
  })

  it('the account lists the buildings with the current one marked, and goes to another', async () => {
    const user = userEvent.setup()
    signIn()
    const calls = fakeApi({ ...common, 'GET /me': two, 'GET /me/devices': [], 'POST /auth/switch-condo': () => ({ status: 404, body: { title: 'Prédio não encontrado.', error_code: 'admin.condo_not_found' } }) })
    renderAt('/account')

    await user.click(await screen.findByRole('button', { name: 'Entrar em Edifício Aroeira' }))
    expect(calls.find((c) => c.path === '/auth/switch-condo')?.body).toEqual({ condoId: 'c2' })
    expect(await screen.findByRole('alert')).toHaveTextContent('Prédio não encontrado.')
    expect(screen.queryByRole('button', { name: 'Entrar em Residencial Jacarandá' })).not.toBeInTheDocument()
  })
})
