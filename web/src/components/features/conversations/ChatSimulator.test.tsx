import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { session } from '../../../app/session/session'
import { fakeApi, renderAt } from '../../../test/server'

describe('conversation simulator', () => {
  function asAdmin(routes: Record<string, unknown>) {
    session.set({ token: 'adm', expiresAt: new Date(Date.now() + 3_600_000).toISOString(), condoId: null, role: 'Admin' })
    return fakeApi({ 'GET /admin/condos': [], ...routes })
  }

  it('the administrator writes as a phone and reads the replies in order', async () => {
    const calls = asAdmin({
      'POST /admin/chat': (body: unknown) => ({
        body: { replies: (body as { text: string }).text === 'Oi' ? ['Olá, Rita.\n1. Abrir um chamado'] : ['Sobre o que é o chamado?', 'Responda com um número.'] },
      }),
    })
    const user = userEvent.setup()
    renderAt('/admin')

    const send = await screen.findByRole('button', { name: 'Enviar' })
    expect(send).toBeDisabled()
    await user.type(screen.getByLabelText('Celular da pessoa'), '(51) 99999-0000')
    await user.type(screen.getByLabelText('Mensagem'), 'Oi')
    await user.click(send)

    const conversation = await screen.findByRole('list', { name: 'Conversa' })
    expect(within(conversation).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Pessoa: Oi', 'Atendimento: Olá, Rita.\n1. Abrir um chamado'])
    expect(screen.getByLabelText('Mensagem')).toHaveValue('')

    await user.type(screen.getByLabelText('Mensagem'), '1')
    await user.click(send)

    expect(await within(conversation).findByText('Responda com um número.')).toBeInTheDocument()
    expect(within(conversation).getAllByRole('listitem')).toHaveLength(5)
    expect(calls.filter((c) => c.path === '/admin/chat').map((c) => c.body)).toEqual(
      [{ phone: '(51) 99999-0000', text: 'Oi' }, { phone: '(51) 99999-0000', text: '1' }])
  })

  it('a text that is not a phone keeps the button off, and changing the phone starts a new conversation', async () => {
    asAdmin({ 'POST /admin/chat': () => ({ body: { replies: ['Olá.'] } }) })
    const user = userEvent.setup()
    renderAt('/admin')

    await user.type(await screen.findByLabelText('Celular da pessoa'), 'ramal 12')
    await user.type(screen.getByLabelText('Mensagem'), 'Oi')
    expect(screen.getByRole('button', { name: 'Enviar' })).toBeDisabled()

    await user.clear(screen.getByLabelText('Celular da pessoa'))
    await user.type(screen.getByLabelText('Celular da pessoa'), '51999990000')
    await user.click(screen.getByRole('button', { name: 'Enviar' }))
    expect(await screen.findByRole('list', { name: 'Conversa' })).toBeInTheDocument()

    await user.type(screen.getByLabelText('Celular da pessoa'), '1')
    expect(screen.queryByRole('list', { name: 'Conversa' })).not.toBeInTheDocument()
  })

  it('a failure of the server is shown and the message stays to be sent again', async () => {
    asAdmin({ 'POST /admin/chat': () => ({ status: 500, body: {} }) })
    const user = userEvent.setup()
    renderAt('/admin')

    await user.type(await screen.findByLabelText('Celular da pessoa'), '51999990000')
    await user.type(screen.getByLabelText('Mensagem'), 'Oi')
    await user.click(screen.getByRole('button', { name: 'Enviar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Algo deu errado. Tente de novo.')
    expect(screen.getByLabelText('Mensagem')).toHaveValue('Oi')
  })
})
