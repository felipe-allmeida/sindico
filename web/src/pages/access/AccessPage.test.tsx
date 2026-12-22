import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { session } from '../../app/session/session'
import { fakeApi, me, renderAt } from '../../test/server'

const invalid = { status: 401, body: { title: 'Este link não vale mais. Peça um novo.', error_code: 'auth.invalid_link' } }
const opened = { body: { token: 'novo', expiresAt: new Date(Date.now() + 3_600_000).toISOString(), condoId: 'c1', role: 'Resident' as const } }
const panel = { 'GET /me': me('Resident'), 'GET /dashboard': {}, 'GET /tickets': [], 'GET /units': [], 'GET /members': [] }
const clarityScript = 'script[src="https://www.clarity.ms/tag/zwk9p4wmmt"]'

function openWith(hash: string) {
  window.history.replaceState(null, '', `/app/access${hash}`)
}

async function fill(user: ReturnType<typeof userEvent.setup>, password: string, repeat: string) {
  await user.type(await screen.findByLabelText('Nova senha'), password)
  await user.type(screen.getByLabelText('Repita a senha'), repeat)
  await user.click(screen.getByRole('button', { name: 'Salvar e entrar' }))
}

beforeEach(() => openWith('#abc123'))
afterEach(() => {
  window.history.replaceState(null, '', '/')
  document.head.querySelector(clarityScript)?.remove()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('the access page', () => {
  it('shows the e-mail of the link and clears the token from the address', async () => {
    const calls = fakeApi({ 'POST /auth/access-link/read': { email: 'paula@predio.test' } })
    renderAt('/access')

    expect(await screen.findByRole('heading', { name: 'Sua senha' })).toBeInTheDocument()
    expect(screen.getByText('Esta é a senha de paula@predio.test no painel.')).toBeInTheDocument()
    expect(screen.getByLabelText('Nova senha')).toHaveAttribute('autocomplete', 'new-password')
    expect(calls.find((c) => c.path === '/auth/access-link/read')?.body).toEqual({ token: 'abc123' })
    expect(window.location.hash).toBe('')
    expect(window.location.pathname + window.location.search).toBe('/app/access')
  })

  it('keeps the search of the address when it clears the token', async () => {
    window.history.replaceState(null, '', '/app/access?x=1#abc123')
    fakeApi({ 'POST /auth/access-link/read': { email: 'paula@predio.test' } })
    renderAt('/access')

    await screen.findByRole('heading', { name: 'Sua senha' })
    expect(window.location.href).toMatch(/\/app\/access\?x=1$/)
  })

  it('refuses two different passwords before calling the server', async () => {
    const calls = fakeApi({ 'POST /auth/access-link/read': { email: 'paula@predio.test' } })
    const user = userEvent.setup()
    renderAt('/access')

    await fill(user, 'segredo-forte', 'segredo-fraco')

    expect(await screen.findByText('As senhas não são iguais.')).toBeInTheDocument()
    expect(calls.filter((c) => c.path === '/auth/access-link')).toHaveLength(0)
  })

  it('refuses 7 characters with the rule', async () => {
    const calls = fakeApi({ 'POST /auth/access-link/read': { email: 'paula@predio.test' } })
    const user = userEvent.setup()
    renderAt('/access')

    await fill(user, '1234567', '1234567')

    expect(await screen.findByText('A senha deve ter de 8 a 128 caracteres.')).toBeInTheDocument()
    expect(calls.filter((c) => c.path === '/auth/access-link')).toHaveLength(0)
  })

  it('sends only the token and password as typed and starts Clarity once inside the panel', async () => {
    vi.stubEnv('PROD', true)
    vi.stubGlobal('clarity', undefined)
    session.set({ ...opened.body, token: 'previous' })
    const calls = fakeApi({ 'POST /auth/access-link/read': { email: 'paula@predio.test' }, 'POST /auth/access-link': () => opened, ...panel })
    const user = userEvent.setup()
    renderAt('/access')

    expect(document.head.querySelector(clarityScript)).toBeNull()
    await screen.findByLabelText('Nova senha')
    expect(document.head.querySelector(clarityScript)).toBeNull()

    await fill(user, '  segredo-forte  ', '  segredo-forte  ')

    expect((await screen.findAllByText('Residencial Jacarandá')).length).toBeGreaterThan(0)
    expect(calls.find((c) => c.path === '/auth/access-link')?.body).toEqual({ token: 'abc123', password: '  segredo-forte  ' })
    expect(session.token()).toBe('novo')
    expect(document.head.querySelectorAll(clarityScript)).toHaveLength(1)
  })

  it('a person of several condos chooses one, and the same password goes again with it', async () => {
    const condos = [{ id: 'c2', name: 'Edifício Aroeira', role: 'Counselor' }, { id: 'c1', name: 'Edifício Figueira', role: 'Resident' }]
    const question = { status: 409, body: { title: 'Este e-mail está em mais de um condomínio. Escolha um.', error_code: 'auth.condo_required', condos } }
    const calls = fakeApi({
      'POST /auth/access-link/read': { email: 'paula@predio.test' },
      'POST /auth/access-link': (body) => (body as { condoId?: string }).condoId ? opened : question,
      ...panel,
    })
    const user = userEvent.setup()
    renderAt('/access')

    await fill(user, ' segredo-forte', ' segredo-forte')

    expect(await screen.findByText('Em qual condomínio você quer entrar?')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Nova senha')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Edifício Figueira/ }))

    await waitFor(() => expect(session.token()).toBe('novo'))
    expect(calls.filter((c) => c.path === '/auth/access-link').map((c) => c.body)).toEqual([
      { token: 'abc123', password: ' segredo-forte' },
      { token: 'abc123', password: ' segredo-forte', condoId: 'c1' },
    ])
  })

  it('going back from the choice of the condo shows the password form again, with the passwords typed', async () => {
    const condos = [{ id: 'c2', name: 'Edifício Aroeira', role: 'Counselor' }, { id: 'c1', name: 'Edifício Figueira', role: 'Resident' }]
    fakeApi({
      'POST /auth/access-link/read': { email: 'paula@predio.test' },
      'POST /auth/access-link': () => ({ status: 409, body: { title: 'Escolha um.', error_code: 'auth.condo_required', condos } }),
    })
    const user = userEvent.setup()
    renderAt('/access')

    await fill(user, 'segredo-forte', 'segredo-forte')
    await user.click(await screen.findByRole('button', { name: 'Voltar' }))

    expect(screen.getByLabelText('Nova senha')).toBeInTheDocument()
    expect(screen.getByLabelText('Nova senha')).toHaveValue('segredo-forte')
    expect(screen.getByLabelText('Repita a senha')).toHaveValue('segredo-forte')
    expect(screen.queryByText('Em qual condomínio você quer entrar?')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Sua senha' })).toBeInTheDocument()
  })

  it('shows the message of the server for a link that is not valid, with the way to the sign-in', async () => {
    fakeApi({ 'POST /auth/access-link/read': () => invalid })
    renderAt('/access')

    expect(await screen.findByRole('alert')).toHaveTextContent('Este link não vale mais. Peça um novo.')
    expect(screen.getByRole('link', { name: 'Ir para a entrada' })).toHaveAttribute('href', '/login')
    expect(screen.queryByLabelText('Nova senha')).not.toBeInTheDocument()
  })

  it('without a token in the address it says the same without calling the server', async () => {
    openWith('')
    const calls = fakeApi({})
    renderAt('/access')

    expect(await screen.findByRole('alert')).toHaveTextContent('Este link não vale mais. Peça um novo.')
    expect(screen.getByRole('link', { name: 'Ir para a entrada' })).toBeInTheDocument()
    expect(calls).toHaveLength(0)
  })

  it('shows the message of the server when the link is refused at the end', async () => {
    fakeApi({ 'POST /auth/access-link/read': { email: 'paula@predio.test' }, 'POST /auth/access-link': () => invalid })
    const user = userEvent.setup()
    renderAt('/access')

    await fill(user, 'segredo-forte', 'segredo-forte')

    expect(await screen.findByRole('alert')).toHaveTextContent('Este link não vale mais.')
    expect(session.token()).toBeNull()
  })

  it('keeps the link when the server did not answer, and reads it again', async () => {
    let asked = 0
    fakeApi({
      'POST /auth/access-link/read': () => ++asked === 1
        ? { status: 429, body: { title: 'Muitas tentativas. Espere alguns minutos e tente de novo.', error_code: 'auth.too_many_attempts' } }
        : { body: { email: 'paula@predio.test' } },
    })
    const user = userEvent.setup()
    renderAt('/access')

    expect(await screen.findByRole('alert')).toHaveTextContent('Muitas tentativas.')
    expect(screen.queryByRole('link', { name: 'Ir para a entrada' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))

    expect(await screen.findByText('Esta é a senha de paula@predio.test no painel.')).toBeInTheDocument()
  })

  it('forgets a device kept by whoever used this browser before', async () => {
    localStorage.setItem('sindico.device', JSON.stringify({ id: 'd1', token: 'de-outra-pessoa', condoId: 'c1' }))
    fakeApi({ 'POST /auth/access-link/read': { email: 'paula@predio.test' }, 'POST /auth/access-link': () => opened, ...panel })
    const user = userEvent.setup()
    renderAt('/access')

    await fill(user, 'segredo-forte', 'segredo-forte')

    await waitFor(() => expect(session.token()).toBe('novo'))
    expect(session.device()).toBeNull()
  })
})
