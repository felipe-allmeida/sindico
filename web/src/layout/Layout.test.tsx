import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { fakeApi, me, renderAt, signIn } from '../test/server'
import { session } from '../app/session/session'

it.each([
  { role: 'Manager', roleText: 'Síndico', firstMenuLink: '/commitments' },
  { role: 'Resident', roleText: 'Morador', firstMenuLink: undefined },
] as const)('shows the $role identity and a final sign-out action in More', async ({ role, roleText, firstMenuLink }) => {
  const user = userEvent.setup()
  const profile = me(role)
  signIn()
  fakeApi({
    'GET /me': { ...profile, permissions: firstMenuLink ? profile.permissions : ['tickets:open'] },
    'GET /tickets': [],
    'GET /auth/options': { googleClientId: null, emailCode: true },
  })
  renderAt('/tickets')

  const nav = await screen.findByRole('navigation', { name: 'Telas' })
  const more = within(nav).getByRole('button', { name: 'Mais' })
  expect(more).toHaveAttribute('aria-expanded', 'false')
  await user.click(more)
  expect(more).toHaveAttribute('aria-expanded', 'true')

  const menu = document.getElementById(more.getAttribute('aria-controls')!)!
  expect(menu.firstElementChild).toHaveTextContent(profile.name)
  expect(menu.firstElementChild).toHaveTextContent(roleText)
  expect(within(menu).queryAllByRole('link')[0]?.getAttribute('href')).toBe(firstMenuLink)

  const signOut = within(menu).getByRole('button', { name: 'Sair' })
  expect(menu.lastElementChild).toBe(signOut)
  await user.click(signOut)
  expect(session.token()).toBeNull()
  expect(nav).not.toBeInTheDocument()
})

it('lets the person pick light or dark in the header, and remembers it on this device', async () => {
  const user = userEvent.setup()
  signIn()
  fakeApi({ 'GET /me': me('Manager'), 'GET /tickets': [] })
  renderAt('/tickets')

  const picker = within((await screen.findAllByRole('banner'))[0]!).getByRole('combobox', { name: 'Tema' })
  expect(picker).toHaveValue('system')
  await user.selectOptions(picker, 'Escuro')
  expect(document.documentElement.dataset.theme).toBe('dark')
  expect(localStorage.getItem('theme')).toBe('dark')

  // Back to the system, the look follows the device again: light here, since the tests run on a light device.
  await user.selectOptions(picker, 'Sistema')
  expect(document.documentElement.dataset.theme).toBe('light')
  expect(localStorage.getItem('theme')).toBe('system')
})
