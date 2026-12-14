import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { fakeApi, me, renderAt, signIn } from '../../test/server'

describe('conversation', () => {
  it('the team reads what a person asked and what the assistant answered', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Manager'),
      'GET /members': [{ userId: 'u7', name: 'Rita Moradora', email: 'rita@predio.test', role: 'Resident' }],
      'GET /units': [],
      'GET /conversations/u7': [
        { id: 'm1', fromPerson: true, text: 'quanto custa reservar o coliving?', files: 0, at: '2026-12-08T18:01:00Z' },
        { id: 'm2', fromPerson: false, text: 'Custa R$ 350,00 por reserva.', files: 0, at: '2026-12-08T18:01:01Z' },
        { id: 'm3', fromPerson: true, text: '', files: 0, at: '2026-12-08T18:02:00Z' },
      ],
    })
    renderAt('/conversations/u7')

    expect(await screen.findByText('quanto custa reservar o coliving?')).toBeInTheDocument()
    expect(screen.getByText('Custa R$ 350,00 por reserva.')).toBeInTheDocument()
    expect(screen.getByText(/^Assistente/)).toBeInTheDocument()
    expect(screen.getByText('Mensagem sem texto, como um áudio.')).toBeInTheDocument()
  })
})
