import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, screen, waitFor } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { session } from '../../app/session/session'
import type { AppleId } from '../../lib/apple'
import type { FacebookSdk } from '../../lib/facebook'
import type { GoogleId } from '../../lib/google'
import { fakeApi, me, renderAt } from '../../test/server'

const newSession = (role = 'Manager', condoId: string | null = 'c1') => ({
  body: { token: 'novo', expiresAt: new Date(Date.now() + 3_600_000).toISOString(), condoId, role },
})

/** The ways of signing in a server offers: by default only the password, which is always there. */
const options = (overrides: Record<string, unknown> = {}) => ({ googleClientId: null, emailCode: false, appleClientId: null, facebookAppId: null, passwordLink: false, ...overrides })

const wrong = { status: 401, body: { title: 'E-mail ou senha incorretos.', error_code: 'auth.invalid_password' } }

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

/** Stands in for the script of Apple: keeps how the screen configured it and answers the popup as Apple would. */
function fakeApple(answer: () => Promise<{ authorization: { id_token: string } }>) {
  const apple = { config: null as Parameters<AppleId['auth']['init']>[0] | null }
  window.AppleID = { auth: { init: (config) => { apple.config = config }, signIn: answer } }
  return apple
}

/** Stands in for the SDK of Facebook: keeps what the screen asked for and answers the popup as Facebook would. */
function fakeFacebook(answer: { authResponse: { accessToken: string } | null }) {
  const facebook = { scope: null as string | null }
  const sdk: FacebookSdk = {
    init: () => {},
    login: (callback, asked) => {
      facebook.scope = asked.scope
      callback(answer)
    },
  }
  window.FB = sdk
  return facebook
}

async function typePassword(user: UserEvent, email: string, password: string) {
  await user.type(await screen.findByLabelText('E-mail'), email)
  await user.type(screen.getByLabelText('Senha'), password)
  await user.click(screen.getByRole('button', { name: 'Entrar' }))
}

afterEach(() => {
  vi.unstubAllEnvs()
  delete window.google
  delete window.AppleID
  delete window.FB
  document.head.querySelectorAll('script[src*="accounts.google.com"], script[src*="apple"], script[src*="facebook"]').forEach((s) => s.remove())
})

describe('signing in with the password', () => {
  it('signs in with e-mail and password and opens the panel', async () => {
    const calls = fakeApi({
      'GET /auth/options': options(),
      'POST /auth/password': () => newSession(),
      'GET /me': me('Manager'),
      'GET /units': [],
      'GET /members': [],
    })
    const user = userEvent.setup()
    renderAt('/units')

    expect(await screen.findByText('Painel do condomínio')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Entrar no painel' })).toBeInTheDocument()
    expect(screen.getByText('Use o e-mail cadastrado no seu prédio.')).toBeInTheDocument()
    expect(await screen.findByText('Ainda não tem acesso? Fale com a equipe do seu prédio.')).toBeInTheDocument()
    expect(screen.getByLabelText('Senha')).toHaveAttribute('autocomplete', 'current-password')
    await typePassword(user, ' paula@predio.test ', 'segredo-forte')

    expect(calls.find((c) => c.path === '/auth/password')?.body).toEqual({ email: 'paula@predio.test', password: 'segredo-forte' })
    expect(await screen.findByRole('heading', { name: 'Unidades' })).toBeInTheDocument()
    expect(session.token()).toBe('novo')
  })

  it('a wrong password shows the message of the server and keeps the e-mail typed', async () => {
    fakeApi({ 'GET /auth/options': options(), 'POST /auth/password': () => wrong })
    const user = userEvent.setup()
    renderAt('/login')

    await typePassword(user, 'paula@predio.test', 'errada')

    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha incorretos.')
    expect(screen.getByLabelText('E-mail')).toHaveValue('paula@predio.test')
    expect(session.token()).toBeNull()
  })

  it('the password is sent exactly as typed', async () => {
    const calls = fakeApi({ 'GET /auth/options': options(), 'POST /auth/password': () => wrong })
    const user = userEvent.setup()
    renderAt('/login')

    await typePassword(user, 'paula@predio.test', '  segredo  ')

    await screen.findByRole('alert')
    expect(calls.find((c) => c.path === '/auth/password')?.body).toEqual({ email: 'paula@predio.test', password: '  segredo  ' })
  })

  it('asks for the e-mail and the password before calling the server', async () => {
    const calls = fakeApi({ 'GET /auth/options': options() })
    const user = userEvent.setup()
    renderAt('/login')

    await user.click(await screen.findByRole('button', { name: 'Entrar' }))

    expect(await screen.findByText('Informe seu e-mail.')).toBeInTheDocument()
    expect(screen.getByText('Informe sua senha.')).toBeInTheDocument()
    expect(screen.getByLabelText('Senha')).toHaveAttribute('aria-describedby', 'password-error')
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0)
  })

  it('where the server sends no e-mail, Create or change the password is shown disabled and says it is coming soon', async () => {
    const calls = fakeApi({ 'GET /auth/options': options() })
    const user = userEvent.setup()
    renderAt('/login')

    const forgot = await screen.findByRole('button', { name: 'Criar ou trocar a senha' })
    expect(forgot).toHaveAttribute('aria-disabled', 'true')
    await user.hover(forgot)
    expect(await screen.findByRole('tooltip')).toHaveTextContent(/^Em breve\.$/)
    await user.click(forgot)
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0)
    expect(screen.getByLabelText('Senha')).toBeInTheDocument()
  })

  it('where the server sends codes but cannot put the address of the site in a link, Create or change the password stays disabled', async () => {
    const calls = fakeApi({ 'GET /auth/options': options({ emailCode: true, passwordLink: false }) })
    const user = userEvent.setup()
    renderAt('/login')

    expect(await screen.findByRole('button', { name: 'Receber um código por e-mail' })).toBeInTheDocument()
    const forgot = screen.getByRole('button', { name: 'Criar ou trocar a senha' })
    expect(forgot).toHaveAttribute('aria-disabled', 'true')
    await user.click(forgot)
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0)
    expect(screen.getByLabelText('Senha')).toBeInTheDocument()
  })

  it('when the server does not say how to sign in, the password still works', async () => {
    const calls = fakeApi({ 'POST /auth/password': () => newSession(), 'GET /me': me('Manager'), 'GET /units': [], 'GET /members': [] })
    const user = userEvent.setup()
    renderAt('/units')

    expect(await screen.findByRole('button', { name: 'Criar ou trocar a senha' })).toHaveAttribute('aria-disabled', 'true')
    await typePassword(user, 'paula@predio.test', 'segredo-forte')

    expect(await screen.findByRole('heading', { name: 'Unidades' })).toBeInTheDocument()
    expect(calls.some((c) => c.path === '/auth/password')).toBe(true)
    expect(screen.queryByRole('button', { name: 'Receber um código por e-mail' })).not.toBeInTheDocument()
  })
})

describe('creating or changing the password by e-mail', () => {
  const neutral = 'Se este e-mail estiver cadastrado, enviamos um link para ele. Ele vale por 1 hora.'

  it('carries the e-mail typed, sends it and says the same whatever the server knows', async () => {
    const calls = fakeApi({ 'GET /auth/options': options({ emailCode: true, passwordLink: true }), 'POST /auth/password-link': () => ({ status: 202, body: {} }) })
    const user = userEvent.setup()
    renderAt('/login')

    await user.type(await screen.findByLabelText('E-mail'), 'paula@predio.test')
    const forgot = screen.getByRole('button', { name: 'Criar ou trocar a senha' })
    expect(forgot).not.toHaveAttribute('aria-disabled')
    await user.click(forgot)

    expect(screen.queryByLabelText('Senha')).not.toBeInTheDocument()
    expect(screen.getByLabelText('E-mail')).toHaveValue('paula@predio.test')
    expect(screen.getByLabelText('E-mail')).toHaveFocus()
    expect(screen.getByText('Vamos enviar para o seu e-mail um link para criar ou trocar a senha.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Enviar link' }))

    expect(await screen.findByRole('status')).toHaveTextContent(neutral)
    expect(calls.filter((c) => c.path === '/auth/password-link').map((c) => c.body)).toEqual([{ email: 'paula@predio.test' }])
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Enviar link' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Voltar para a entrada' }))
    expect(screen.getByLabelText('Senha')).toBeInTheDocument()
  })

  it('asks for a valid e-mail before calling the server, and goes back without sending', async () => {
    const calls = fakeApi({ 'GET /auth/options': options({ emailCode: true, passwordLink: true }) })
    const user = userEvent.setup()
    renderAt('/login')

    await user.click(await screen.findByRole('button', { name: 'Criar ou trocar a senha' }))
    expect(screen.getByLabelText('E-mail')).toHaveValue('')
    await user.click(screen.getByRole('button', { name: 'Enviar link' }))

    expect(await screen.findByText('Informe seu e-mail.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Voltar para a entrada' }))
    expect(screen.getByLabelText('Senha')).toBeInTheDocument()
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0)
  })

  it('a refusal of the server shows its message and keeps the form', async () => {
    let refusal = { status: 404, body: { title: 'O envio do link por e-mail não está disponível. Use a sua conta Google.', error_code: 'auth.email_unavailable' } }
    fakeApi({ 'GET /auth/options': options({ emailCode: true, passwordLink: true }), 'POST /auth/password-link': () => refusal })
    const user = userEvent.setup()
    renderAt('/login')

    await user.type(await screen.findByLabelText('E-mail'), 'paula@predio.test')
    await user.click(screen.getByRole('button', { name: 'Criar ou trocar a senha' }))
    await user.click(screen.getByRole('button', { name: 'Enviar link' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('O envio do link por e-mail não está disponível. Use a sua conta Google.')
    expect(screen.queryByText(neutral)).not.toBeInTheDocument()

    refusal = { status: 400, body: { title: 'Informe um e-mail válido.', error_code: 'identity.invalid_email' } }
    await user.click(screen.getByRole('button', { name: 'Enviar link' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Informe um e-mail válido.')
    expect(screen.getByLabelText('E-mail')).toHaveValue('paula@predio.test')
  })
})

describe('the ways a server offers', () => {
  it('shows Apple and Facebook only when the server has them', async () => {
    fakeApi({ 'GET /auth/options': options() })
    const first = renderAt('/login')

    expect(await screen.findByLabelText('E-mail')).toHaveFocus()
    expect(screen.queryByRole('button', { name: 'Entrar com Apple' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Entrar com Facebook' })).not.toBeInTheDocument()
    expect(screen.queryByText('ou com e-mail e senha')).not.toBeInTheDocument()
    first.unmount()

    fakeApple(() => new Promise(() => {}))
    fakeFacebook({ authResponse: null })
    fakeApi({ 'GET /auth/options': options({ appleClientId: 'com.sindico.web', facebookAppId: '1234' }) })
    renderAt('/login')

    expect(await screen.findByRole('button', { name: 'Entrar com Apple' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Entrar com Facebook' })).toBeInTheDocument()
    expect(screen.getByText('ou com e-mail e senha')).toBeInTheDocument()
    expect(screen.getByLabelText('E-mail')).not.toHaveFocus()
  })

  it('the code by e-mail is offered only when the server sends it', async () => {
    fakeApi({ 'GET /auth/options': options() })
    const first = renderAt('/login')
    expect(await screen.findByLabelText('E-mail')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Receber um código por e-mail' })).not.toBeInTheDocument()
    first.unmount()

    fakeApi({ 'GET /auth/options': options({ emailCode: true }) })
    const user = userEvent.setup()
    renderAt('/login')
    await user.click(await screen.findByRole('button', { name: 'Receber um código por e-mail' }))

    expect(screen.getByText('Enviamos um código de 6 números para o seu e-mail.')).toBeInTheDocument()
    expect(screen.getByLabelText('E-mail')).toHaveFocus()
    expect(screen.queryByLabelText('Senha')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Entrar com senha' }))
    expect(screen.getByLabelText('Senha')).toBeInTheDocument()
  })
})

describe('signing in with Apple', () => {
  it('the button is configured with the Services ID of the server and the token of Apple opens the session', async () => {
    // The tests run at the root; the built panel is served under /app.
    vi.stubEnv('BASE_URL', '/app/')
    const apple = fakeApple(async () => ({ authorization: { id_token: 'token-da-apple' } }))
    const calls = fakeApi({ 'GET /auth/options': options({ appleClientId: 'com.sindico.web' }), 'POST /auth/apple': () => newSession(), 'GET /me': me('Manager'), 'GET /units': [], 'GET /members': [] })
    const user = userEvent.setup()
    renderAt('/units')

    const button = await screen.findByRole('button', { name: 'Entrar com Apple' })
    await waitFor(() => expect(button).toBeEnabled())
    expect(apple.config).toEqual({ clientId: 'com.sindico.web', scope: 'email', redirectURI: `${location.origin}/app/login`, usePopup: true })
    await user.click(button)

    expect(await screen.findByRole('heading', { name: 'Unidades' })).toBeInTheDocument()
    expect(calls.find((c) => c.path === '/auth/apple')?.body).toEqual({ idToken: 'token-da-apple' })
  })

  it('closing the popup of Apple is not an error, and anything else is', async () => {
    let refusal = { error: 'popup_closed_by_user' }
    fakeApple(() => Promise.reject(refusal))
    const calls = fakeApi({ 'GET /auth/options': options({ appleClientId: 'com.sindico.web' }) })
    const user = userEvent.setup()
    renderAt('/login')
    const button = await screen.findByRole('button', { name: 'Entrar com Apple' })
    await waitFor(() => expect(button).toBeEnabled())

    await user.click(button)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    refusal = { error: 'user_cancelled_authorize' }
    await user.click(button)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    refusal = { error: 'popup_blocked_by_browser' }
    await user.click(button)
    expect(await screen.findByRole('alert')).toHaveTextContent('A Apple não concluiu a entrada. Tente de novo.')
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0)
  })

  it('a person the server refuses sees the message of the server', async () => {
    fakeApple(async () => ({ authorization: { id_token: 'token-escondido' } }))
    fakeApi({
      'GET /auth/options': options({ appleClientId: 'com.sindico.web' }),
      'POST /auth/apple': () => ({ status: 401, body: { title: 'A Apple escondeu o e-mail desta conta. Nos ajustes do seu ID Apple, pare de usar Entrar com a Apple neste app e entre de novo, ou entre de outra forma.', error_code: 'auth.apple_private_email' } }),
    })
    const user = userEvent.setup()
    renderAt('/login')
    const button = await screen.findByRole('button', { name: 'Entrar com Apple' })
    await waitFor(() => expect(button).toBeEnabled())

    await user.click(button)

    expect(await screen.findByRole('alert')).toHaveTextContent('A Apple escondeu o e-mail desta conta. Nos ajustes do seu ID Apple, pare de usar Entrar com a Apple neste app e entre de novo, ou entre de outra forma.')
    expect(session.token()).toBeNull()
  })
})

describe('signing in with Facebook', () => {
  it('asks Facebook for the e-mail and the token of Facebook opens the session', async () => {
    const facebook = fakeFacebook({ authResponse: { accessToken: 'token-do-facebook' } })
    const calls = fakeApi({ 'GET /auth/options': options({ facebookAppId: '1234' }), 'POST /auth/facebook': () => newSession(), 'GET /me': me('Manager'), 'GET /units': [], 'GET /members': [] })
    const user = userEvent.setup()
    renderAt('/units')

    const button = await screen.findByRole('button', { name: 'Entrar com Facebook' })
    await waitFor(() => expect(button).toBeEnabled())
    await user.click(button)

    expect(await screen.findByRole('heading', { name: 'Unidades' })).toBeInTheDocument()
    expect(facebook.scope).toBe('email')
    expect(calls.find((c) => c.path === '/auth/facebook')?.body).toEqual({ accessToken: 'token-do-facebook' })
  })

  it('giving up on the popup of Facebook calls nobody', async () => {
    fakeFacebook({ authResponse: null })
    const calls = fakeApi({ 'GET /auth/options': options({ facebookAppId: '1234' }) })
    const user = userEvent.setup()
    renderAt('/login')
    const button = await screen.findByRole('button', { name: 'Entrar com Facebook' })
    await waitFor(() => expect(button).toBeEnabled())

    await user.click(button)

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0)
  })

  it('when the scripts of Apple and Facebook do not load the screen says so and the password still works', async () => {
    const append = vi.spyOn(document.head, 'appendChild').mockImplementation((node) => {
      queueMicrotask(() => (node as HTMLScriptElement).onerror?.(new Event('error')))
      return node
    })
    fakeApi({ 'GET /auth/options': options({ appleClientId: 'com.sindico.web', facebookAppId: '1234' }), 'POST /auth/password': () => newSession(), 'GET /me': me('Manager'), 'GET /units': [], 'GET /members': [] })
    const user = userEvent.setup()
    renderAt('/units')

    expect(await screen.findByText('Não deu para carregar a entrada com Apple. Confira a conexão e recarregue a página.')).toBeInTheDocument()
    expect(await screen.findByText('Não deu para carregar a entrada com Facebook. Confira a conexão e recarregue a página.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Entrar com Apple' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Entrar com Facebook' })).toBeDisabled()
    append.mockRestore()

    await typePassword(user, 'paula@predio.test', 'segredo-forte')
    expect(await screen.findByRole('heading', { name: 'Unidades' })).toBeInTheDocument()
  })
})

describe('signing in with Google', () => {
  it('the button is configured with the client ID of the server and the token opens the session', async () => {
    const google = fakeGoogle()
    const calls = fakeApi({
      'GET /auth/options': options({ googleClientId: 'id-do-teste' }),
      'POST /auth/google': () => newSession(),
      'GET /me': me('Manager'),
      'GET /units': [],
      'GET /members': [],
    })
    renderAt('/units')

    await waitFor(() => expect(google.clientId).toBe('id-do-teste'))
    expect(google.button).toMatchObject({ locale: 'pt-BR', shape: 'pill' })
    expect(screen.getByText('ou com e-mail e senha')).toBeInTheDocument()
    expect(screen.getByLabelText('E-mail')).toBeInTheDocument()

    await google.answer('token-do-google')

    expect(calls.find((c) => c.path === '/auth/google')?.body).toEqual({ idToken: 'token-do-google' })
    expect(session.token()).toBe('novo')
    expect(await screen.findByRole('heading', { name: 'Unidades' })).toBeInTheDocument()
  })

  it('an account the server refuses sees the message of the server and stays out', async () => {
    const google = fakeGoogle()
    fakeApi({
      'GET /auth/options': options({ googleClientId: 'id-do-teste' }),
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
      'GET /auth/options': options({ googleClientId: 'id-do-teste' }),
      'POST /auth/google': () => newSession('Admin', null),
      'GET /admin/condos': [],
    })
    renderAt('/login')
    await waitFor(() => expect(google.clientId).toBe('id-do-teste'))

    await google.answer('token-do-admin')

    expect(await screen.findByRole('heading', { name: 'Prédios' })).toBeInTheDocument()
  })

  it('when the script of Google does not load the screen says so and the password still works', async () => {
    const append = vi.spyOn(document.head, 'appendChild').mockImplementation((node) => {
      queueMicrotask(() => (node as HTMLScriptElement).onerror?.(new Event('error')))
      return node
    })
    fakeApi({ 'GET /auth/options': options({ googleClientId: 'id-do-teste' }), 'POST /auth/password': () => newSession(), 'GET /me': me('Manager'), 'GET /units': [], 'GET /members': [] })
    const user = userEvent.setup()
    renderAt('/units')

    expect(await screen.findByRole('alert')).toHaveTextContent('Não deu para carregar a entrada com Google. Confira a conexão e recarregue a página.')
    append.mockRestore()

    await typePassword(user, 'paula@predio.test', 'segredo-forte')
    expect(await screen.findByRole('heading', { name: 'Unidades' })).toBeInTheDocument()
  })
})

describe('a person of more than one building', () => {
  const condos = [{ id: 'c2', name: 'Edifício Aroeira', role: 'Counselor' }, { id: 'c1', name: 'Edifício Figueira', role: 'Manager' }]
  const question = { status: 409, body: { title: 'Este e-mail está em mais de um condomínio. Escolha um.', error_code: 'auth.condo_required', condos } }
  const chosen = (body: unknown) => (body as { condoId?: string }).condoId

  it('a person of several condos chooses after the password', async () => {
    const calls = fakeApi({
      'GET /auth/options': options(),
      'POST /auth/password': (body) => chosen(body) ? newSession('Counselor', chosen(body)) : question,
    })
    const user = userEvent.setup()
    renderAt('/login')
    await typePassword(user, 'paula@predio.test', ' segredo ')

    expect(await screen.findByText('Em qual condomínio você quer entrar?')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Edifício Aroeira/ }))

    await waitFor(() => expect(session.get()?.condoId).toBe('c2'))
    expect(calls.filter((c) => c.path === '/auth/password').map((c) => c.body)).toEqual([
      { email: 'paula@predio.test', password: ' segredo ' },
      { email: 'paula@predio.test', password: ' segredo ', condoId: 'c2' },
    ])
  })

  it('chooses the building after the code, which goes again with the choice', async () => {
    const calls = fakeApi({
      'GET /auth/options': options({ emailCode: true }),
      'POST /auth/request-code': () => ({ status: 202 }),
      'POST /auth/verify-code': (body) => chosen(body) ? newSession('Manager', chosen(body)) : question,
      'GET /me': me('Manager'),
      'GET /units': [],
      'GET /members': [],
    })
    const user = userEvent.setup()
    renderAt('/units')
    await user.click(await screen.findByRole('button', { name: 'Receber um código por e-mail' }))
    await user.type(screen.getByLabelText('E-mail'), 'paula@predio.test')
    await user.click(screen.getByRole('button', { name: 'Receber código' }))
    await user.type(await screen.findByLabelText('Código'), '123456')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByText('Em qual condomínio você quer entrar?')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Edifício Aroeira/ })).toHaveTextContent('Conselheiro')
    await user.click(screen.getByRole('button', { name: /Edifício Figueira/ }))

    expect(await screen.findByRole('heading', { name: 'Unidades' })).toBeInTheDocument()
    expect(calls.filter((c) => c.path === '/auth/verify-code').map((c) => c.body)).toEqual([
      { email: 'paula@predio.test', code: '123456' },
      { email: 'paula@predio.test', code: '123456', condoId: 'c1' },
    ])
  })

  it('chooses the building after Google too', async () => {
    const google = fakeGoogle()
    const calls = fakeApi({
      'GET /auth/options': options({ googleClientId: 'id-do-teste' }),
      'POST /auth/google': (body) => chosen(body) ? newSession('Counselor', chosen(body)) : question,
    })
    const user = userEvent.setup()
    renderAt('/login')
    await waitFor(() => expect(google.clientId).toBe('id-do-teste'))
    await google.answer('token-do-google')
    await user.click(await screen.findByRole('button', { name: /Edifício Aroeira/ }))

    await waitFor(() => expect(session.get()?.condoId).toBe('c2'))
    expect(calls.filter((c) => c.path === '/auth/google').at(-1)?.body).toEqual({ idToken: 'token-do-google', condoId: 'c2' })
  })

  it('sees why the choice failed and can start again', async () => {
    const google = fakeGoogle()
    fakeApi({
      'GET /auth/options': options({ googleClientId: 'id-do-teste' }),
      'POST /auth/google': (body) => chosen(body) ? { status: 401, body: { title: 'O Google não confirmou esta entrada. Tente de novo.', error_code: 'auth.invalid_google_token' } } : question,
    })
    const user = userEvent.setup()
    renderAt('/login')
    await waitFor(() => expect(google.clientId).toBe('id-do-teste'))
    await google.answer('token-vencido')
    await user.click(await screen.findByRole('button', { name: /Edifício Aroeira/ }))

    expect(await screen.findByRole('alert')).toHaveTextContent('O Google não confirmou esta entrada. Tente de novo.')
    expect(session.token()).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Usar outro e-mail' }))
    expect(await screen.findByLabelText('Senha')).toBeInTheDocument()
  })
})

describe('too many attempts', () => {
  const tooMany = { status: 429, body: { title: 'Muitas tentativas. Espere alguns minutos e tente de novo.', error_code: 'auth.too_many_attempts' } }

  it('asking for a code too often shows the message of the server and stays on the e-mail', async () => {
    fakeApi({
      'GET /auth/options': { googleClientId: null, emailCode: true },
      'POST /auth/request-code': () => tooMany,
    })
    const user = userEvent.setup()
    renderAt('/login')

    await user.click(await screen.findByRole('button', { name: 'Receber um código por e-mail' }))
    await user.type(screen.getByLabelText('E-mail'), 'paula@predio.com')
    await user.click(screen.getByRole('button', { name: 'Receber código' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Muitas tentativas. Espere alguns minutos e tente de novo.')
    expect(screen.getByLabelText('E-mail')).toBeInTheDocument()
    expect(session.token()).toBeNull()
  })

  it('typing codes too often shows the message of the server and does not sign in', async () => {
    fakeApi({
      'GET /auth/options': { googleClientId: null, emailCode: true },
      'POST /auth/request-code': () => ({ status: 202 }),
      'POST /auth/verify-code': () => tooMany,
    })
    const user = userEvent.setup()
    renderAt('/login')

    await user.click(await screen.findByRole('button', { name: 'Receber um código por e-mail' }))
    await user.type(screen.getByLabelText('E-mail'), 'paula@predio.com')
    await user.click(screen.getByRole('button', { name: 'Receber código' }))
    await user.type(await screen.findByLabelText('Código'), '123456')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Muitas tentativas. Espere alguns minutos e tente de novo.')
    expect(session.token()).toBeNull()
  })
})

describe('the legal texts on the sign-in', () => {
  it('says that signing in accepts the terms, with a link to each legal text', async () => {
    fakeApi({ 'GET /auth/options': options() })
    renderAt('/login')

    expect(await screen.findByRole('link', { name: 'Termos de Serviço' })).toHaveAttribute('href', '/termos')
    expect(screen.getByRole('link', { name: 'Política de Privacidade' })).toHaveAttribute('href', '/privacidade')
    expect(screen.getByText(/Ao entrar, você concorda com os/)).toBeInTheDocument()
  })
})
