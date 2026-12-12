import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { session } from '../../../app/session'
import type { GoogleId } from '../../../lib/google'
import { fakeApi, me, renderAt } from '../../../test/server'

const newSession = (role = 'Manager', condoId: string | null = 'c1') => ({
  body: { token: 'novo', expiresAt: new Date(Date.now() + 3_600_000).toISOString(), condoId, role },
})

/** Stands in for the script of Google: keeps what the screen configured, and lets the test answer as Google would. */
function fakeGoogle() {
  let callback: ((response: { credential?: string }) => void) | undefined
  const google = {
    clientId: null as string | null,
    button: null as Record<string, string | number> | null,
    answer: (credential: string) => act(async () => callback?.({ credential })),
  }
  const id: GoogleId = {
    initialize: (options) => {
      google.clientId = options.client_id
      callback = options.callback
    },
    renderButton: (_parent, options) => {
      google.button = options
    },
  }
  window.google = { accounts: { id } }
  return google
}

afterEach(() => {
  delete window.google
  document.head.querySelectorAll('script[src*="accounts.google.com"]').forEach((s) => s.remove())
})

describe('signing in with Google', () => {
  it('the button is configured with the client ID of the server and the token opens the session', async () => {
    const google = fakeGoogle()
    const calls = fakeApi({
      'GET /auth/options': { googleClientId: 'id-do-teste', emailCode: true },
      'POST /auth/google': () => newSession(),
      'GET /me': me('Manager'),
      'GET /units': [],
      'GET /members': [],
    })
    renderAt('/units')

    expect(await screen.findByText('Use a conta Google do e-mail cadastrado no seu prédio.')).toBeInTheDocument()
    await waitFor(() => expect(google.clientId).toBe('id-do-teste'))
    expect(google.button).toMatchObject({ locale: 'pt-BR' })
    expect(screen.getByText('ou')).toBeInTheDocument()
    expect(screen.getByLabelText('E-mail')).toBeInTheDocument()

    await google.answer('token-do-google')

    expect(calls.find((c) => c.path === '/auth/google')?.body).toEqual({ idToken: 'token-do-google' })
    expect(session.token()).toBe('novo')
    expect(await screen.findByRole('heading', { name: 'Unidades' })).toBeInTheDocument()
  })

  it('an account the server refuses sees the message of the server and stays out', async () => {
    const google = fakeGoogle()
    fakeApi({
      'GET /auth/options': { googleClientId: 'id-do-teste', emailCode: true },
      'POST /auth/google': () => ({ status: 401, body: { title: 'Este e-mail não tem acesso a nenhum condomínio.', error_code: 'auth.no_condo' } }),
    })
    renderAt('/login')
    await waitFor(() => expect(google.clientId).toBe('id-do-teste'))

    await google.answer('token-de-estranho')

    expect(await screen.findByRole('alert')).toHaveTextContent('Este e-mail não tem acesso a nenhum condomínio.')
    expect(session.token()).toBeNull()
  })

  it('the administrator lands on the screen above the buildings', async () => {
    const google = fakeGoogle()
    fakeApi({
      'GET /auth/options': { googleClientId: 'id-do-teste', emailCode: false },
      'POST /auth/google': () => newSession('Admin', null),
      'GET /admin/condos': [],
    })
    renderAt('/login')
    await waitFor(() => expect(google.clientId).toBe('id-do-teste'))

    await google.answer('token-do-admin')

    expect(await screen.findByRole('heading', { name: 'Prédios' })).toBeInTheDocument()
  })

  it('a server that sends no e-mail offers only Google', async () => {
    fakeGoogle()
    fakeApi({ 'GET /auth/options': { googleClientId: 'id-do-teste', emailCode: false } })
    renderAt('/login')

    expect(await screen.findByText('Use a conta Google do e-mail cadastrado no seu prédio.')).toBeInTheDocument()
    expect(screen.queryByLabelText('E-mail')).not.toBeInTheDocument()
    expect(screen.queryByText('ou')).not.toBeInTheDocument()
  })

  it('a server without Google offers only the code, and one that offers nothing says so', async () => {
    fakeApi({ 'GET /auth/options': { googleClientId: null, emailCode: true } })
    const first = renderAt('/login')
    expect(await screen.findByLabelText('E-mail')).toBeInTheDocument()
    expect(screen.queryByText('Use a conta Google do e-mail cadastrado no seu prédio.')).not.toBeInTheDocument()
    first.unmount()

    fakeApi({ 'GET /auth/options': { googleClientId: null, emailCode: false } })
    renderAt('/login')
    expect(await screen.findByRole('alert')).toHaveTextContent('A entrada no painel está indisponível agora. Tente de novo mais tarde.')
  })

  it('when the script of Google does not load the screen says so and the code still works', async () => {
    const append = vi.spyOn(document.head, 'appendChild').mockImplementation((node) => {
      queueMicrotask(() => (node as HTMLScriptElement).onerror?.(new Event('error')))
      return node
    })
    fakeApi({ 'GET /auth/options': { googleClientId: 'id-do-teste', emailCode: true }, 'POST /auth/request-code': () => ({ status: 202 }) })
    const user = userEvent.setup()
    renderAt('/login')

    expect(await screen.findByRole('alert')).toHaveTextContent('Não deu para carregar a entrada com Google. Confira a conexão e recarregue a página.')
    append.mockRestore()

    await user.type(screen.getByLabelText('E-mail'), 'paula@predio.test')
    await user.click(screen.getByRole('button', { name: 'Receber código' }))
    expect(await screen.findByLabelText('Código')).toBeInTheDocument()
  })
})
