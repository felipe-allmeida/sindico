import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { fakeApi, me, renderAt, signIn } from '../test/server'
import { session } from './session'

it.each([
  { role: 'Manager', roleText: 'Síndico', firstMenuLink: '/conversations' },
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
