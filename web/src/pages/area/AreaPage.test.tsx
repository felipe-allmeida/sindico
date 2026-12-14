import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { fakeApi, me, renderAt, signIn } from '../../test/server'

describe('how an area is booked', () => {
  const court = { id: 'a2', name: 'Quadra', hours: '', capacity: null, needsBooking: true, rules: '', photos: [],
    booking: { mode: 'Elsewhere', period: 'Day', shifts: [], link: 'https://portal.exemplo.test/reservas', notes: 'Entre com o CPF.' } }

  it('the card links to where the booking is made', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/areas': [court] })
    renderAt('/areas')

    expect(await screen.findByRole('link', { name: 'Reservar em outro site' })).toHaveAttribute('href', 'https://portal.exemplo.test/reservas')
    expect(screen.getByText('Entre com o CPF.')).toBeInTheDocument()
  })

  it('the team sets shifts for a booking made with it', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Staff'), 'GET /building/areas': [court], 'PUT /building/areas/a2': court })
    const user = userEvent.setup()
    renderAt('/areas/a2')

    expect(await screen.findByLabelText('Endereço da reserva')).toHaveValue('https://portal.exemplo.test/reservas')
    await user.click(screen.getByRole('radio', { name: 'Reserva com a administração' }))
    expect(screen.queryByLabelText('Endereço da reserva')).not.toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: 'Uma reserva vale um turno' }))
    await user.type(screen.getByLabelText('Nome do turno 1'), 'Noite')
    await user.type(screen.getByLabelText('Início do turno 1'), '19:00')
    await user.type(screen.getByLabelText('Fim do turno 1'), '23:00')
    await user.click(screen.getByRole('button', { name: 'Adicionar turno' }))
    expect(screen.getByLabelText('Nome do turno 2')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Remover turno 2' }))
    await user.type(screen.getByLabelText('Limite por pessoa no mês'), '2x')
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toMatchObject({
      needsBooking: true, booking: { mode: 'Team', period: 'Shift', shifts: [{ name: 'Noite', start: '19:00', end: '23:00' }], link: '', notes: 'Entre com o CPF.', maxPerMonth: 2 },
    }))
  })
})
