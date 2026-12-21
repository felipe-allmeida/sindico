import { describe, expect, it, vi } from 'vitest'
import { session } from '../app/session/session'
import { signIn } from '../test/server'
import { api, ApiError, errorMessage } from './client'

function respond(status: number, body?: unknown) {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(body === undefined ? null : JSON.stringify(body), { status })))
}

describe('API client', () => {
  it('sends the token and returns the JSON', async () => {
    signIn()
    respond(200, { ok: 1 })
    expect(await api('/me')).toEqual({ ok: 1 })
    const [url, init] = vi.mocked(fetch).mock.calls[0]!
    expect(url).toBe('/api/me')
    expect((init!.headers as Record<string, string>).Authorization).toBe('Bearer t')
  })

  it('calls the address in the page when the API has an address of its own', async () => {
    const meta = document.createElement('meta')
    meta.setAttribute('name', 'sindico-api')
    meta.setAttribute('content', 'https://api.example.test/')
    document.head.append(meta)
    try {
      respond(200, { ok: 1 })
      await api('/me')
      expect(vi.mocked(fetch).mock.calls[0]![0]).toBe('https://api.example.test/me')
    } finally {
      meta.remove()
    }
  })

  it('turns the API problem into an error with its code', async () => {
    respond(409, { title: 'Unidade não encontrada.', error_code: 'units.not_found' })
    const error = await api('/patients', { method: 'POST', body: {} }).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 409, code: 'units.not_found', message: 'Unidade não encontrada.' })
  })

  it('a session expired on the server ends the local session', async () => {
    signIn()
    respond(401)
    await expect(api('/me')).rejects.toMatchObject({ status: 401, message: 'Sua sessão terminou. Entre de novo.' })
    expect(session.get()).toBeNull()
  })

  it('a refusal with a code ends only that request, not the session', async () => {
    signIn()
    respond(401, { title: 'Este link não vale mais. Peça um novo.', error_code: 'auth.invalid_link' })
    await expect(api('/auth/access-link/read', { method: 'POST', body: { token: 'x' } }))
      .rejects.toMatchObject({ status: 401, code: 'auth.invalid_link' })
    expect(session.get()).not.toBeNull()
  })

  it('a 401 without a code ends the session even when the problem has a title', async () => {
    signIn()
    respond(401, { title: 'Unauthorized', status: 401 })
    await expect(api('/me')).rejects.toMatchObject({ status: 401, code: null, message: 'Sua sessão terminou. Entre de novo.' })
    expect(session.get()).toBeNull()
  })

  it('a framework problem without a code uses the site message, not its English title', async () => {
    respond(404, { title: 'Not Found', status: 404 })
    await expect(api('/patients/x')).rejects.toMatchObject({ status: 404, code: null, message: 'Não encontrado.' })
  })

  it('too many attempts without a code still says so in Portuguese', async () => {
    respond(429)
    await expect(api('/auth/request-code', { method: 'POST', body: {} })).rejects.toMatchObject({
      status: 429, code: null, message: 'Muitas tentativas. Espere alguns minutos e tente de novo.',
    })
  })

  it('204 has no body', async () => {
    respond(204)
    expect(await api('/patients/1/note', { method: 'PUT', body: { text: 'x' } })).toBeUndefined()
  })

  it('without network, shows a Portuguese message', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch') }))
    const error = await api('/me').catch((e: unknown) => e)
    expect(errorMessage(error)).toBe('Sem conexão com o servidor. Tente de novo em instantes.')
    expect(errorMessage(new Error('x'))).toBe('Algo deu errado. Tente de novo.')
  })

  it('a session expired in the browser is ignored', () => {
    session.set({ token: 'old', expiresAt: new Date(Date.now() - 1000).toISOString(), condoId: 'c', role: 'Owner' })
    expect(session.token()).toBeNull()
  })
})
