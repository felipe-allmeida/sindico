import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { fakeApi, me, renderAt, signIn } from '../../test/server'

describe('conversations', () => {
  it('the team sees on the home page how the assistant was used and what stays open', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Manager'),
      'GET /conversations/summary': { days: 30, people: 4, messages: 12, asks: 12, answered: 7, noAnswer: 3, requestsOpened: 2, unanswered: [{ userId: 'u7', text: 'quais operadoras de internet atendem o prédio?', at: '2026-12-08T18:01:00Z' }] },
      'GET /tickets/overview': { days: 30, stalledDays: 3, stalled: 1, oldest: [{ id: 't1', number: 41, subject: 'Portão travando', status: 'Open', openedAt: '2026-12-01T10:00:00Z' }], opened: 5, byCategory: [{ category: 'Maintenance', count: 4 }, { category: 'Billing', count: 1 }], resolved: 2, averageResolutionHours: 20 },
    })
    renderAt('/')

    // The questions nobody answered wait on the home page in one line that leads to where they are answered, as the request stalled for days.
    expect(await screen.findByRole('link', { name: /3 perguntas sem resposta/ })).toHaveAttribute('href', '/info')
    expect(screen.getByRole('link', { name: /Portão travando/ })).toHaveAttribute('href', '/tickets/t1')
    expect(await screen.findByRole('link', { name: /Respondidos pela assistente/ })).toHaveTextContent('7 de 12')
  })

  it('the team opens the conversation of a person from the list', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Manager'),
      'GET /members': [{ userId: 'u7', name: 'Rita Moradora', email: 'rita@predio.test', role: 'Resident' }],
      'GET /units': [],
      'GET /conversations': [{ userId: 'u7', lastAt: '2026-12-08T18:01:00Z', asked: 2 }],
      'GET /conversations/u7': [
        { id: 'm1', fromPerson: true, text: 'quanto custa reservar o coliving?', files: 0, at: '2026-12-08T18:01:00Z' },
        { id: 'm2', fromPerson: false, text: 'Custa R$ 350,00 por reserva.', files: 0, at: '2026-12-08T18:01:01Z' },
        { id: 'm3', fromPerson: true, text: '', files: 0, at: '2026-12-08T18:02:00Z' },
      ],
    })
    const user = userEvent.setup()
    renderAt('/conversations')

    await user.click(await screen.findByRole('link', { name: /Rita Moradora/ }))

    expect(await screen.findByText('quanto custa reservar o coliving?')).toBeInTheDocument()
  })

  it.each(['Resident', 'Counselor', 'Staff'] as const)('a %s has no link to the conversations', async (role) => {
    signIn()
    fakeApi({ 'GET /me': me(role), 'GET /building/areas': [] })
    renderAt('/areas')

    expect(await screen.findByText('Nenhuma área comum ainda.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Conversas' })).not.toBeInTheDocument()
  })

  it.each(['Manager', 'DeputyManager'] as const)('the %s has the link to the conversations', async (role) => {
    signIn()
    fakeApi({ 'GET /me': me(role), 'GET /building/areas': [] })
    renderAt('/areas')

    expect(await screen.findByText('Nenhuma área comum ainda.')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Conversas' })[0]).toHaveAttribute('href', '/conversations')
  })
})
