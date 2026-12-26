import { screen, within } from '@testing-library/react'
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

  it('each ask closes with how it ended: answered, not answered with the way to register the answer, or the request it became', async () => {
    signIn()
    fakeApi({
      'GET /me': me('DeputyManager'),
      'GET /members': [{ userId: 'u7', name: 'Rita Moradora', email: 'rita@predio.test', role: 'Resident' }],
      'GET /units': [],
      'GET /conversations/u7': [
        { id: 'm1', fromPerson: true, text: 'O portão para no meio.', files: 0, at: '2026-12-08T18:01:00Z', outcome: 'RequestOpened', requestId: 't38', requestNumber: 1038 },
        { id: 'm2', fromPerson: false, text: 'Abri o chamado 1038.', files: 0, at: '2026-12-08T18:01:01Z' },
        { id: 'm3', fromPerson: true, text: 'Quero reservar o salão.', files: 0, at: '2026-12-09T18:01:00Z' },
        { id: 'm4', fromPerson: false, text: 'Em qual turno?', files: 0, at: '2026-12-09T18:01:01Z' },
        { id: 'm5', fromPerson: true, text: 'Noite', files: 0, at: '2026-12-09T18:02:00Z', outcome: 'Answered' },
        { id: 'm6', fromPerson: false, text: 'Pronto, pedi o salão.', files: 0, at: '2026-12-09T18:02:01Z' },
        { id: 'm7', fromPerson: true, text: 'Posso receber encomenda no domingo?', files: 0, at: '2026-12-10T10:00:00Z', outcome: 'NoAnswer' },
        { id: 'm8', fromPerson: false, text: 'Não encontrei essa informação.', files: 0, at: '2026-12-10T10:00:01Z' },
        { id: 'm9', fromPerson: true, text: 'A lâmpada do hall queimou.', files: 0, at: '2026-11-01T10:00:00Z', outcome: 'RequestOpened', requestId: null, requestNumber: null },
        { id: 'm10', fromPerson: false, text: 'Abri um chamado.', files: 0, at: '2026-11-01T10:00:01Z' },
      ],
    })
    renderAt('/conversations/u7')

    const under = async (text: string) => within((await screen.findByText(text)).closest('li')!)
    // The link opens the request the message opened, by its number.
    expect((await under('Abri o chamado 1038.')).getByRole('link', { name: 'Ver o chamado 1038' })).toHaveAttribute('href', '/tickets/t38')
    // The ask that took two messages has one result, under the end of it.
    expect((await under('Em qual turno?')).queryByText('Respondeu')).not.toBeInTheDocument()
    expect((await under('Pronto, pedi o salão.')).getByText('Respondeu')).toBeInTheDocument()
    expect(screen.getAllByText('Respondeu')).toHaveLength(1)
    const missed = await under('Não encontrei essa informação.')
    expect(missed.getByText('Não soube responder')).toBeInTheDocument()
    expect(missed.getByRole('link', { name: 'Cadastrar resposta' })).toHaveAttribute('href', '/info')
    // A request opened before the message recorded which one it was is named, with nothing to open.
    const old = await under('Abri um chamado.')
    expect(old.getByText('Virou chamado')).toBeInTheDocument()
    expect(old.queryByRole('link')).not.toBeInTheDocument()
    expect(screen.getByText('Só leitura: aqui quem responde é a assistente, pelo WhatsApp.')).toBeInTheDocument()
  })
})
