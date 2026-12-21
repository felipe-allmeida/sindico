import { describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fakeApi, me, renderAt, signIn } from '../../test/server'
import { renew } from './renew'
import { session } from './session'

const later = () => new Date(Date.now() + 3_600_000).toISOString()
const fresh = (device: { id: string; token: string } | null = null) => ({ token: 'novo', expiresAt: later(), condoId: 'c1', role: 'Manager', device })
const kept = { id: 'd1', token: 'renovacao', condoId: 'c1' }
const panel = { 'GET /me': me('Manager'), 'GET /units': [], 'GET /members': [] }
const chrome = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

describe('the remembered device in the browser', () => {
  it('is kept apart from the session, outlives it and only goes when forgotten', () => {
    session.set(fresh({ id: 'd1', token: 'renovacao' }))

    expect(session.device()).toEqual(kept)
    expect(sessionStorage.getItem('sindico.session')).not.toContain('renovacao')

    session.set(fresh())
    session.clear()
    expect(session.device()).toEqual(kept)

    session.forget()
    expect(session.device()).toBeNull()
  })

  it('is not kept for a session of no building, nor when the stored one is broken', () => {
    session.set({ ...fresh({ id: 'd1', token: 'x' }), condoId: null, role: 'Admin' })
    expect(session.device()).toBeNull()

    for (const broken of [{ id: 'd1' }, { id: 'd1', token: 'x' }, { id: 'd1', condoId: 'c1' }, { token: 'x', condoId: 'c1' }]) {
      localStorage.setItem('sindico.device', JSON.stringify(broken))
      expect(session.device()).toBeNull()
    }
    localStorage.setItem('sindico.device', 'null')
    expect(session.device()).toBeNull()
    localStorage.setItem('sindico.device', 'nao-e-json')
    expect(session.device()).toBeNull()
  })

  it('asks once for a new session while the first answer is on its way', async () => {
    localStorage.setItem('sindico.device', JSON.stringify(kept))
    const calls = fakeApi({ 'POST /auth/renew': fresh() })

    const [first, second] = await Promise.all([renew(), renew()])

    expect([first, second]).toEqual([true, true])
    expect(calls.map((c) => c.body)).toEqual([{ condoId: 'c1', token: 'renovacao' }])
    expect(session.token()).toBe('novo')
  })

  it('without a device there is nothing to renew', async () => {
    const calls = fakeApi({})

    expect(await renew()).toBe(false)
    expect(calls).toEqual([])
  })
})

describe('signing in on a remembered device', () => {
  it('sends the choice and the name of the device with the code, and keeps the device', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(chrome)
    const calls = fakeApi({
      'GET /auth/options': { googleClientId: null, emailCode: true },
      'POST /auth/request-code': () => ({ status: 202 }),
      'POST /auth/verify-code': () => ({ body: fresh({ id: 'd1', token: 'renovacao' }) }),
      ...panel,
    })
    const user = userEvent.setup()
    renderAt('/units')

    await user.click(await screen.findByRole('button', { name: 'Receber um código por e-mail' }))
    await user.click(screen.getByLabelText('Lembrar este aparelho por 30 dias'))
    await user.type(screen.getByLabelText('E-mail'), 'paula@predio.test')
    await user.click(screen.getByRole('button', { name: 'Receber código' }))
    expect(screen.getByLabelText('Lembrar este aparelho por 30 dias')).toBeChecked()
    await user.type(await screen.findByLabelText('Código'), '123456')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByRole('heading', { name: 'Unidades' })).toBeInTheDocument()
    expect(calls.find((c) => c.path === '/auth/verify-code')?.body).toEqual({
      email: 'paula@predio.test', code: '123456', remember: true, deviceName: 'Chrome · Windows',
    })
    expect(session.device()).toEqual(kept)
  })

  it('remembers nothing unless the person chooses it', async () => {
    const calls = fakeApi({
      'GET /auth/options': { googleClientId: null, emailCode: true },
      'POST /auth/request-code': () => ({ status: 202 }),
      'POST /auth/verify-code': () => ({ body: fresh() }),
      ...panel,
    })
    const user = userEvent.setup()
    renderAt('/units')

    await user.click(await screen.findByRole('button', { name: 'Receber um código por e-mail' }))
    expect(screen.getByText('Você não vai precisar entrar de novo para voltar. Deixe desmarcado em computador compartilhado.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('E-mail'), 'paula@predio.test')
    await user.click(screen.getByRole('button', { name: 'Receber código' }))
    await user.type(await screen.findByLabelText('Código'), '123456')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByRole('heading', { name: 'Unidades' })).toBeInTheDocument()
    expect(calls.find((c) => c.path === '/auth/verify-code')?.body).toEqual({ email: 'paula@predio.test', code: '123456' })
    expect(session.device()).toBeNull()
  })

  it('sends the choice with the password too, and keeps it when the building is chosen', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(chrome)
    const condos = [{ id: 'c1', name: 'Edifício Aurora', role: 'Manager' }, { id: 'c2', name: 'Edifício Norte', role: 'Resident' }]
    const calls = fakeApi({
      'GET /auth/options': { googleClientId: null, emailCode: false },
      'POST /auth/password': (body) => (body as { condoId?: string }).condoId
        ? { body: fresh({ id: 'd1', token: 'renovacao' }) }
        : { status: 409, body: { title: 'Escolha um.', error_code: 'auth.condo_required', condos } },
      ...panel,
    })
    const user = userEvent.setup()
    renderAt('/units')

    await user.type(await screen.findByLabelText('E-mail'), 'paula@predio.test')
    await user.type(screen.getByLabelText('Senha'), 'segredo123')
    await user.click(screen.getByLabelText('Lembrar este aparelho por 30 dias'))
    await user.click(screen.getByRole('button', { name: 'Entrar' }))
    await user.click(await screen.findByRole('button', { name: /Edifício Aurora/ }))

    expect(await screen.findByRole('heading', { name: 'Unidades' })).toBeInTheDocument()
    const sent = { email: 'paula@predio.test', password: 'segredo123', remember: true, deviceName: 'Chrome · Windows' }
    expect(calls.filter((c) => c.path === '/auth/password').map((c) => c.body)).toEqual([sent, { ...sent, condoId: 'c1' }])
    expect(session.device()).toEqual(kept)
  })
})

describe('opening the panel again', () => {
  it('a remembered device opens it without the sign-in', async () => {
    localStorage.setItem('sindico.device', JSON.stringify(kept))
    const calls = fakeApi({ 'POST /auth/renew': fresh(), ...panel })
    renderAt('/units')

    expect(await screen.findByRole('heading', { name: 'Unidades' })).toBeInTheDocument()
    expect(calls.filter((c) => c.path === '/auth/renew').map((c) => c.body)).toEqual([{ condoId: 'c1', token: 'renovacao' }])
    expect(screen.queryByText('Entre no painel')).not.toBeInTheDocument()
  })

  it('a device the server refused goes to the sign-in and is forgotten', async () => {
    localStorage.setItem('sindico.device', JSON.stringify(kept))
    fakeApi({
      'POST /auth/renew': () => ({ status: 401, body: { title: 'Este aparelho não está mais lembrado. Entre de novo.', error_code: 'auth.device_not_remembered' } }),
      'GET /auth/options': { googleClientId: null, emailCode: true },
    })
    renderAt('/units')

    expect(await screen.findByLabelText('E-mail')).toBeInTheDocument()
    expect(session.device()).toBeNull()
  })

  it('too many attempts from here go to the sign-in but keep the device for the next time', async () => {
    localStorage.setItem('sindico.device', JSON.stringify(kept))
    fakeApi({
      'POST /auth/renew': () => ({ status: 429, body: { title: 'Muitas tentativas. Espere alguns minutos e tente de novo.', error_code: 'auth.too_many_attempts' } }),
      'GET /auth/options': { googleClientId: null, emailCode: true },
    })
    renderAt('/units')

    expect(await screen.findByLabelText('E-mail')).toBeInTheDocument()
    expect(session.device()).toEqual(kept)
  })

  it('without a connection it goes to the sign-in but keeps the device for the next time', async () => {
    localStorage.setItem('sindico.device', JSON.stringify(kept))
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline') }))
    renderAt('/units')

    expect(await screen.findByText('Entrar no painel')).toBeInTheDocument()
    expect(session.device()).toEqual(kept)
  })
})

describe('the remembered devices in the account', () => {
  const devices = [
    { id: 'd1', name: 'Chrome · Windows', createdAt: '2026-12-01T15:00:00Z', lastUsedAt: '2026-12-15T15:00:00Z', expiresAt: '2026-12-31T15:00:00Z' },
    { id: 'd2', name: '', createdAt: '2026-11-20T15:00:00Z', lastUsedAt: '2026-11-21T15:00:00Z', expiresAt: '2026-12-20T15:00:00Z' },
  ]
  const account = { 'GET /tickets': [], 'GET /building/reservations': [], 'GET /building/obligations': { open: 0, overdue: 0, dueSoon: 0, items: [] }, 'GET /me': me('Manager') }

  it('lists them, marks this one and ends another after asking', async () => {
    signIn()
    localStorage.setItem('sindico.device', JSON.stringify(kept))
    const calls = fakeApi({ ...account, 'GET /me/devices': devices, 'DELETE /me/devices/d2': () => ({ status: 204 }) })
    const user = userEvent.setup()
    renderAt('/account')

    const card = await screen.findByRole('heading', { name: 'Aparelhos lembrados' }).then((h) => h.closest('section')!)
    expect(await within(card).findByText('Chrome · Windows')).toBeInTheDocument()
    expect(within(card).getByText('Este aparelho')).toBeInTheDocument()
    expect(within(card).getByText('Aparelho sem nome')).toBeInTheDocument()
    expect(within(card).getByText('Desde 01/12/2026 · até 31/12/2026')).toBeInTheDocument()

    await user.click(within(card).getByRole('button', { name: 'Encerrar Aparelho sem nome' }))
    await user.click(within(card).getByRole('button', { name: 'Sim, encerrar' }))

    await waitFor(() => expect(calls.some((c) => c.method === 'DELETE' && c.path === '/me/devices/d2')).toBe(true))
    expect(session.device()).toEqual(kept)
    // The list is asked again after the end, so the device ended leaves it.
    await waitFor(() => expect(calls.filter((c) => c.method === 'GET' && c.path === '/me/devices')).toHaveLength(2))
  })

  it('ending this device forgets it here too', async () => {
    signIn()
    localStorage.setItem('sindico.device', JSON.stringify(kept))
    fakeApi({ ...account, 'GET /me/devices': devices, 'DELETE /me/devices/d1': () => ({ status: 204 }) })
    const user = userEvent.setup()
    renderAt('/account')

    const card = await screen.findByRole('heading', { name: 'Aparelhos lembrados' }).then((h) => h.closest('section')!)
    await user.click(await within(card).findByRole('button', { name: 'Encerrar Chrome · Windows' }))
    expect(within(card).getByText('Este aparelho vai pedir para entrar de novo.')).toBeInTheDocument()
    await user.click(within(card).getByRole('button', { name: 'Sim, encerrar' }))

    await waitFor(() => expect(session.device()).toBeNull())
  })

  it('a new password forgets this device and asks for the list again, because the server ended them all', async () => {
    signIn()
    localStorage.setItem('sindico.device', JSON.stringify(kept))
    const calls = fakeApi({ ...account, 'GET /me/devices': devices, 'PUT /me/password': () => ({ status: 204 }) })
    const user = userEvent.setup()
    renderAt('/account')

    await screen.findByText('Chrome · Windows')
    await user.type(screen.getByLabelText('Nova senha'), 'segredo123')
    await user.type(screen.getByLabelText('Repita a senha'), 'segredo123')
    await user.click(screen.getByRole('button', { name: 'Salvar senha' }))

    expect(await screen.findByText('Senha salva')).toBeInTheDocument()
    expect(session.device()).toBeNull()
    await waitFor(() => expect(calls.filter((c) => c.method === 'GET' && c.path === '/me/devices')).toHaveLength(2))
  })

  it('says when there is none', async () => {
    signIn()
    fakeApi({ ...account, 'GET /me/devices': [] })
    renderAt('/account')

    expect(await screen.findByText('Nenhum aparelho lembrado. Escolha isso na hora de entrar.')).toBeInTheDocument()
  })

  it('signing out ends this device on the server and forgets it', async () => {
    signIn()
    localStorage.setItem('sindico.device', JSON.stringify(kept))
    const calls = fakeApi({ ...account, 'GET /me/devices': devices, 'DELETE /me/devices/d1': () => ({ status: 204 }), 'GET /auth/options': { googleClientId: null, emailCode: true } })
    const user = userEvent.setup()
    renderAt('/account')

    await user.click(await screen.findByRole('button', { name: 'Sair da conta' }))

    expect(await screen.findByLabelText('E-mail')).toBeInTheDocument()
    expect(calls.filter((c) => c.method === 'DELETE').map((c) => c.path)).toEqual(['/me/devices/d1'])
    expect(session.device()).toBeNull()
  })

  it('signing out in another building only forgets the device here', async () => {
    signIn()
    localStorage.setItem('sindico.device', JSON.stringify({ ...kept, condoId: 'c9' }))
    const calls = fakeApi({ ...account, 'GET /me/devices': [], 'GET /auth/options': { googleClientId: null, emailCode: true } })
    const user = userEvent.setup()
    renderAt('/account')

    await user.click(await screen.findByRole('button', { name: 'Sair da conta' }))

    expect(await screen.findByLabelText('E-mail')).toBeInTheDocument()
    expect(calls.filter((c) => c.method === 'DELETE')).toEqual([])
    expect(session.device()).toBeNull()
  })
})
