import { screen, waitFor, within, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { fullDate, todayISO } from '../../lib/dates'
import { fakeApi, me, renderAt, signIn } from '../../test/server'

const today = todayISO()

describe('bookings', () => {
  const hall = { id: 'a3', name: 'Salão', hours: '', capacity: null, needsBooking: true, rules: '', photos: [],
    booking: { mode: 'Team', period: 'Shift', shifts: [{ name: 'Tarde', start: '13:00', end: '18:00' }, { name: 'Noite', start: '19:00', end: '23:00' }], link: '', notes: '', needsApproval: true } }
  const booking = { id: 'r1', areaId: 'a3', areaName: 'Salão', userId: 'u9', date: '2027-01-16', shift: 'Noite', shiftHours: '19:00-23:00', note: 'Aniversário.', status: 'Pending', answer: '', createdAt: '2026-12-08T18:00:00Z', mine: false }

  it('a resident asks for a shift that is free and sees their bookings', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Resident'), 'GET /building/areas': [hall], 'GET /building/reservations': [{ ...booking, mine: true, status: 'Confirmed' }],
      'GET /building/areas/a3/taken': [{ date: '2027-01-16', shift: 'Noite' }], 'POST /building/reservations': () => ({ status: 201, body: { ...booking, id: 'r2', shift: 'Tarde', mine: true } }),
    })
    const user = userEvent.setup()
    renderAt('/reservations')

    expect(await screen.findByText('Confirmada')).toBeInTheDocument()
    expect(screen.queryByText('Agenda')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Reservar' }))
    expect(await screen.findByText('Escolha o dia e, quando a área tem turnos, o turno.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Dia'), { target: { value: '2027-01-16' } })
    await user.click(screen.getByRole('combobox', { name: 'Turno' }))
    await waitFor(() => expect(screen.getByRole('option', { name: /Noite/ })).toHaveAttribute('aria-disabled', 'true'))
    await user.click(screen.getByRole('option', { name: /^Tarde/ }))
    await user.click(screen.getByRole('button', { name: 'Reservar' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ areaId: 'a3', date: '2027-01-16', shift: 'Tarde', note: '' }))
    expect(await screen.findByText('Reserva pedida. A administração vai confirmar.')).toBeInTheDocument()
  })

  it('the team confirms and refuses what waits', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /building/areas': [hall], 'GET /building/reservations': [booking], 'GET /building/areas/a3/taken': [], 'GET /members': [], 'GET /building/draws': [],
      'PUT /building/reservations/r1/confirm': booking, 'PUT /building/reservations/r1/refuse': booking,
    })
    const user = userEvent.setup()
    renderAt('/reservations')

    expect(await screen.findByText('Aniversário.')).toBeInTheDocument()
    expect(screen.getByText('Dia livre: sem reserva e sem pedido.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^Confirmar Salão/ }))
    await waitFor(() => expect(calls.some((c) => c.path === '/building/reservations/r1/confirm')).toBe(true))

    await user.type(screen.getByLabelText(/^Motivo para Salão/), 'Dia de obra.')
    await user.click(screen.getByRole('button', { name: /^Recusar Salão/ }))
    await waitFor(() => expect(calls.find((c) => c.path === '/building/reservations/r1/refuse')?.body).toEqual({ reason: 'Dia de obra.' }))
  })

  it('the team sees on the calendar what each day holds and marks a day for a draw', async () => {
    signIn()
    // today comes from the top of the file
    const first = { ...booking, date: today }
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /building/areas': [hall], 'GET /building/areas/a3/taken': [], 'GET /members': [], 'GET /building/draws': [],
      'GET /building/reservations': [first, { ...first, id: 'r2', userId: 'u8' }, { ...first, id: 'r3', shift: 'Tarde', shiftHours: '13:00-18:00', status: 'Confirmed' }, { ...first, id: 'r4', shift: 'Tarde', status: 'Cancelled' }],
      'POST /building/draws': () => ({ status: 201, body: { id: 'd1', areaId: 'a3', areaName: 'Salão', date: today, title: 'Festa', open: true, entries: null } }),
    })
    const user = userEvent.setup()
    renderAt('/reservations')

    const cell = await screen.findByRole('button', { name: `${fullDate(today)}: 1 conflito, 1 confirmada, 2 aguardando` })
    expect(cell).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getAllByText('Mais 1 pedido para o mesmo horário. Confirmar um recusa o outro.')).toHaveLength(4)
    expect(within(screen.getByRole('region', { name: 'Dia escolhido' })).getAllByRole('heading', { name: 'Salão' })).toHaveLength(3)

    await user.click(screen.getByRole('button', { name: 'Marcar este dia para sorteio' }))
    await user.click(screen.getByRole('button', { name: 'Marcar sorteio' }))
    expect(await screen.findByText('Informe que data é essa.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Que data é essa'), 'Festa')
    await user.click(screen.getByRole('button', { name: 'Marcar sorteio' }))
    await waitFor(() => expect(calls.find((c) => c.path === '/building/draws' && c.method === 'POST')?.body).toEqual({ areaId: 'a3', date: today, title: 'Festa' }))

    await user.click(screen.getByRole('button', { name: 'Mês seguinte' }))
    await user.click(screen.getByRole('button', { name: 'Mês anterior' }))
    expect(screen.getByRole('button', { name: `${fullDate(today)}: 1 conflito, 1 confirmada, 2 aguardando` })).toBeInTheDocument()
  })

  it('a day given by a draw is not confirmed by hand, and the team runs the draw after being told it cannot be undone', async () => {
    signIn()
    // today comes from the top of the file
    const first = { ...booking, date: today }
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /building/areas': [hall], 'GET /building/areas/a3/taken': [], 'GET /members': [],
      'GET /building/reservations': [first, { ...first, id: 'r2', userId: 'u8' }],
      'GET /building/draws': [{ id: 'd1', areaId: 'a3', areaName: 'Salão', date: today, title: 'Réveillon', open: true, entries: 2 }],
      'PUT /building/draws/d1/run': [], 'PUT /building/draws/d1/remove': () => ({ status: 204, body: null }),
    })
    const user = userEvent.setup()
    renderAt('/reservations')

    expect(await screen.findByRole('button', { name: `${fullDate(today)}: sorteio: Réveillon, 2 aguardando` })).toBeInTheDocument()
    expect(screen.getByText('Salão · 2 pedidos no sorteio')).toBeInTheDocument()
    expect(screen.getAllByText('Aguarda o sorteio: Réveillon')).toHaveLength(4)
    expect(screen.queryByRole('button', { name: /^Confirmar Salão/ })).not.toBeInTheDocument()
    expect(screen.queryByText(/^Mais 1 pedido/)).not.toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /^Recusar Salão/ })).toHaveLength(4)

    await user.click(screen.getByRole('button', { name: 'Fazer o sorteio de Réveillon, Salão' }))
    expect(screen.getByText(/Não dá para desfazer\.$/)).toBeInTheDocument()
    expect(calls.some((c) => c.path === '/building/draws/d1/run')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Voltar' }))
    await user.click(screen.getByRole('button', { name: 'Fazer o sorteio de Réveillon, Salão' }))
    await user.click(screen.getByRole('button', { name: 'Sortear agora' }))
    await waitFor(() => expect(calls.some((c) => c.path === '/building/draws/d1/run' && c.method === 'PUT')).toBe(true))
  })

  it('a resident is told about the draw, the limit of the month and why a request was not kept', async () => {
    signIn()
    const limited = { ...hall, booking: { ...hall.booking, maxPerMonth: 2 } }
    const calls = fakeApi({
      'GET /me': me('Resident'), 'GET /building/areas': [limited],
      'GET /building/reservations': [{ ...booking, mine: true, status: 'Refused', cause: 'NotDrawn' }, { ...booking, id: 'r5', mine: true, status: 'Refused', cause: 'OtherConfirmed' }],
      'GET /building/areas/a3/taken': [{ date: '2027-01-16', shift: 'Noite', waiting: true }, { date: '2027-01-17', shift: 'Noite', waiting: true }, { date: '2027-01-17', shift: 'Tarde', waiting: false }],
      'GET /building/draws': [{ id: 'd1', areaId: 'a3', areaName: 'Salão', date: '2027-01-16', title: 'Réveillon', open: true, entries: null }],
      'POST /building/reservations': () => ({ status: 201, body: { ...booking, id: 'r2', mine: true } }),
    })
    const user = userEvent.setup()
    renderAt('/reservations')

    expect(await screen.findByText('O dia foi a sorteio e este pedido não foi sorteado.')).toBeInTheDocument()
    expect(screen.getByText('Outra reserva foi confirmada para esse horário.')).toBeInTheDocument()
    expect(screen.getByText('Cada pessoa pode ter até 2 reservas dessa área por mês.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Dia'), { target: { value: '2027-01-17' } })
    await user.click(screen.getByRole('combobox', { name: 'Turno' }))
    await waitFor(() => expect(screen.getByRole('option', { name: /Tarde/ })).toHaveAttribute('aria-disabled', 'true'))
    expect(screen.getByRole('option', { name: /Noite/ })).not.toHaveAttribute('aria-disabled')
    expect(screen.queryByText(/Já existe pedido/)).not.toBeInTheDocument()
    await user.click(screen.getByRole('option', { name: /^Noite/ }))
    expect(screen.getByText('Já existe pedido para esse horário. A administração escolhe qual confirmar.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Dia'), { target: { value: '2027-01-16' } })
    expect(await screen.findByText('Esse dia é por sorteio (Réveillon). O seu pedido entra no sorteio.')).toBeInTheDocument()
    expect(screen.queryByText(/Já existe pedido/)).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Reservar' }))
    await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ areaId: 'a3', date: '2027-01-16', shift: 'Noite', note: '' }))
    expect(await screen.findByText('Pedido registrado. Você será avisado do resultado do sorteio.')).toBeInTheDocument()
  })
})
