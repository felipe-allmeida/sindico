import { screen, waitFor, within, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { fullDate, shiftMonth, todayISO } from '../../lib/dates'
import { fakeApi, me, renderAt, signIn } from '../../test/server'

const today = todayISO()
// A day of the next month, so the form accepts it and the calendar shows it after one step forward.
const later = `${shiftMonth(today.slice(0, 7), 1)}-16`
const laterNext = `${shiftMonth(today.slice(0, 7), 1)}-17`

describe('bookings', () => {
  const hall = { id: 'a3', name: 'Salão', hours: '', capacity: 60, needsBooking: true, rules: '', photos: [],
    booking: { mode: 'Team', period: 'Shift', shifts: [{ name: 'Tarde', start: '13:00', end: '18:00' }, { name: 'Noite', start: '19:00', end: '23:00' }], link: '', notes: '', needsApproval: true } }
  const grill = { ...hall, id: 'a4', name: 'Churrasqueira', capacity: 20, booking: { ...hall.booking, period: 'Day', shifts: [] } }
  const booking = { id: 'r1', areaId: 'a3', areaName: 'Salão', userId: 'u9', date: later, shift: 'Noite', shiftHours: '19:00-23:00', note: 'Aniversário.', status: 'Pending', answer: '', createdAt: '2026-12-08T18:00:00Z', mine: false }
  const people = { 'GET /members': [{ userId: 'u9', name: 'Bianca Tavares', email: 'bianca@predio.test', role: 'Resident', phone: null }],
    'GET /units': [{ id: 'un1', part: '', block: 'B', number: '201', residents: [{ userId: 'u9', kind: 'Owner' }] }] }

  it('a resident sees their bookings, which days other units hold without who, and asks for a free shift', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Resident'), 'GET /building/areas': [hall], 'GET /building/draws': [],
      'GET /building/reservations': [{ ...booking, mine: true, status: 'Confirmed' }],
      'GET /building/areas/a3/taken': [{ date: later, shift: 'Noite' }, { date: later, shift: 'Tarde', waiting: true }],
      'POST /building/reservations': () => ({ status: 201, body: { ...booking, id: 'r2', shift: 'Tarde', mine: true } }),
    })
    const user = userEvent.setup()
    renderAt('/reservations')

    expect(await screen.findByRole('tab', { name: 'Minhas reservas (1)' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('button', { name: /^Cancelar Salão/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Aprovar/ })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Mês seguinte' }))
    await user.click(await screen.findByRole('button', { name: `${fullDate(later)}: 1 confirmada, 1 ocupado por outra unidade` }))
    const day = screen.getByRole('region', { name: 'Dia escolhido' })
    expect(within(day).getByText('Pedido em análise')).toBeInTheDocument()
    expect(within(day).getByText('Tarde · outra unidade')).toBeInTheDocument()
    // The resident never learns who asked: names and units are not even fetched.
    expect(calls.some((c) => c.path === '/members' || c.path === '/units')).toBe(false)

    await user.click(screen.getByRole('button', { name: 'Nova reserva' }))
    await user.click(screen.getByRole('button', { name: 'Reservar' }))
    expect(await screen.findByText('Escolha o dia e, quando a área tem turnos, o turno.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Dia'), { target: { value: later } })
    await user.click(screen.getByRole('combobox', { name: 'Turno' }))
    await waitFor(() => expect(screen.getByRole('option', { name: /Noite/ })).toHaveAttribute('aria-disabled', 'true'))
    await user.click(screen.getByRole('option', { name: /^Tarde/ }))
    await user.click(screen.getByRole('button', { name: 'Reservar' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ areaId: 'a3', date: later, shift: 'Tarde', note: '' }))
    expect(await screen.findByText('Reserva pedida. A administração vai confirmar.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Voltar às reservas' }))
    expect(await screen.findByRole('heading', { name: 'Reservas' })).toBeInTheDocument()
  })

  it('the team sees first what waits, with who asked, approves at once and refuses only after giving the reason', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /building/areas': [hall], 'GET /building/reservations': [booking], 'GET /building/draws': [], ...people,
      'PUT /building/reservations/r1/confirm': booking, 'PUT /building/reservations/r1/refuse': booking,
    })
    const user = userEvent.setup()
    renderAt('/reservations')

    expect(await screen.findByRole('tab', { name: 'Para aprovar (1)' })).toHaveAttribute('aria-selected', 'true')
    expect(await screen.findByText('Noite (19:00–23:00) · B 201 · Bianca Tavares')).toBeInTheDocument()
    expect(screen.getByText('Aniversário.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^Aprovar Salão/ }))
    await waitFor(() => expect(calls.some((c) => c.path === '/building/reservations/r1/confirm')).toBe(true))

    await user.click(screen.getByRole('button', { name: /^Recusar Salão/ }))
    expect(calls.some((c) => c.path === '/building/reservations/r1/refuse')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Voltar' }))
    await user.click(screen.getByRole('button', { name: /^Recusar Salão/ }))
    await user.type(screen.getByLabelText('Motivo (o morador recebe)'), 'Dia de obra.')
    await user.click(screen.getByRole('button', { name: 'Recusar reserva' }))
    await waitFor(() => expect(calls.find((c) => c.path === '/building/reservations/r1/refuse')?.body).toEqual({ reason: 'Dia de obra.' }))
  })

  it('the cards of the areas tell how each one is booked and choosing one shows only its bookings', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Manager'), 'GET /building/areas': [hall, grill], 'GET /building/draws': [], ...people,
      'GET /building/reservations': [booking, { ...booking, id: 'r2', areaId: 'a4', areaName: 'Churrasqueira', shift: '', shiftHours: '', date: laterNext }],
    })
    const user = userEvent.setup()
    renderAt('/reservations')

    const cards = await screen.findByRole('group', { name: 'Áreas' })
    const hallCard = within(cards).getByRole('button', { name: /^Salão/ })
    expect(hallCard).toHaveTextContent('até 60 pessoas · 2 turnos')
    expect(hallCard).toHaveTextContent('1pela frente')
    expect(within(cards).getByRole('button', { name: /^Churrasqueira/ })).toHaveTextContent('até 20 pessoas · dia inteiro')
    expect(screen.getByRole('tab', { name: 'Para aprovar (2)' })).toBeInTheDocument()

    await user.click(hallCard)
    expect(hallCard).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('tab', { name: 'Para aprovar (1)' })).toBeInTheDocument()
    expect(screen.getByText('Mostrando só Salão.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Mostrar todas as áreas' }))
    expect(screen.getByRole('tab', { name: 'Para aprovar (2)' })).toBeInTheDocument()
  })

  it('the calendar outlines what each day holds and the day chosen opens beside it, where a draw can be marked', async () => {
    signIn()
    const first = { ...booking, date: today }
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /building/areas': [hall], 'GET /building/draws': [], ...people,
      'GET /building/reservations': [first, { ...first, id: 'r2', userId: 'u8' }, { ...first, id: 'r3', shift: 'Tarde', shiftHours: '13:00-18:00', status: 'Confirmed' }, { ...first, id: 'r4', shift: 'Tarde', status: 'Cancelled' }],
      'POST /building/draws': () => ({ status: 201, body: { id: 'd1', areaId: 'a3', areaName: 'Salão', date: today, title: 'Festa', open: true, entries: null } }),
    })
    const user = userEvent.setup()
    renderAt('/reservations')

    const cell = await screen.findByRole('button', { name: `${fullDate(today)}: 1 confirmada, 2 aguardando` })
    expect(cell).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getAllByText('Mais 1 pedido para o mesmo horário. Confirmar um recusa o outro.').length).toBeGreaterThan(0)

    await user.click(cell)
    expect(screen.getByRole('tab', { name: /\(3\)$/ })).toHaveAttribute('aria-selected', 'true')
    const day = screen.getByRole('region', { name: 'Dia escolhido' })
    expect(within(day).getAllByRole('heading', { name: /^Salão/ })).toHaveLength(3)
    expect(within(day).getByText('Confirmada')).toBeInTheDocument()

    await user.click(within(day).getByRole('button', { name: 'Marcar este dia para sorteio' }))
    await user.click(within(day).getByRole('button', { name: 'Marcar sorteio' }))
    expect(await screen.findByText('Informe que data é essa.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Que data é essa'), 'Festa')
    await user.click(within(day).getByRole('button', { name: 'Marcar sorteio' }))
    await waitFor(() => expect(calls.find((c) => c.path === '/building/draws' && c.method === 'POST')?.body).toEqual({ areaId: 'a3', date: today, title: 'Festa' }))

    await user.click(screen.getByRole('button', { name: 'Mês seguinte' }))
    await user.click(screen.getByRole('button', { name: 'Mês anterior' }))
    expect(screen.getByRole('button', { name: `${fullDate(today)}: 1 confirmada, 2 aguardando` })).toBeInTheDocument()
  })

  it('a day given by a draw is not approved by hand, and the team runs the draw after being told it cannot be undone', async () => {
    signIn()
    const first = { ...booking, date: today }
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /building/areas': [hall], ...people,
      'GET /building/reservations': [first, { ...first, id: 'r2', userId: 'u8' }],
      'GET /building/draws': [{ id: 'd1', areaId: 'a3', areaName: 'Salão', date: today, title: 'Réveillon', open: true, entries: 2 }],
      'PUT /building/draws/d1/run': [], 'PUT /building/draws/d1/remove': () => ({ status: 204, body: null }),
    })
    const user = userEvent.setup()
    renderAt('/reservations')

    expect(await screen.findByRole('button', { name: `${fullDate(today)}: sorteio: Réveillon, 2 aguardando` })).toBeInTheDocument()
    expect(screen.getAllByText('Aguarda o sorteio: Réveillon').length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: /^Aprovar Salão/ })).not.toBeInTheDocument()
    expect(screen.queryByText(/^Mais 1 pedido/)).not.toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /^Recusar Salão/ })).toHaveLength(2)

    await user.click(screen.getAllByRole('tab')[1]!)
    expect(screen.getByText('Salão · 2 pedidos no sorteio')).toBeInTheDocument()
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
      'GET /building/areas/a3/taken': [{ date: later, shift: 'Noite', waiting: true }, { date: laterNext, shift: 'Noite', waiting: true }, { date: laterNext, shift: 'Tarde', waiting: false }],
      'GET /building/draws': [{ id: 'd1', areaId: 'a3', areaName: 'Salão', date: later, title: 'Réveillon', open: true, entries: null }],
      'POST /building/reservations': () => ({ status: 201, body: { ...booking, id: 'r2', mine: true } }),
    })
    const user = userEvent.setup()
    renderAt('/reservations')

    expect(await screen.findByText('O dia foi a sorteio e este pedido não foi sorteado.')).toBeInTheDocument()
    expect(screen.getByText('Outra reserva foi confirmada para esse horário.')).toBeInTheDocument()
    expect(screen.getAllByText('Não aprovada')).toHaveLength(2)

    await user.click(screen.getByRole('button', { name: 'Nova reserva' }))
    expect(screen.getByText('Cada pessoa pode ter até 2 reservas dessa área por mês.')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Dia'), { target: { value: laterNext } })
    await user.click(screen.getByRole('combobox', { name: 'Turno' }))
    await waitFor(() => expect(screen.getByRole('option', { name: /Tarde/ })).toHaveAttribute('aria-disabled', 'true'))
    expect(screen.getByRole('option', { name: /Noite/ })).not.toHaveAttribute('aria-disabled')
    await user.click(screen.getByRole('option', { name: /^Noite/ }))
    expect(screen.getByText('Já existe pedido para esse horário. A administração escolhe qual confirmar.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Dia'), { target: { value: later } })
    expect(await screen.findByText('Esse dia é por sorteio (Réveillon). O seu pedido entra no sorteio.')).toBeInTheDocument()
    expect(screen.queryByText(/Já existe pedido/)).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Reservar' }))
    await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ areaId: 'a3', date: later, shift: 'Noite', note: '' }))
    expect(await screen.findByText('Pedido registrado. Você será avisado do resultado do sorteio.')).toBeInTheDocument()
  })

  it('the link of an area opens the form with that area chosen', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/areas': [hall, grill], 'GET /building/reservations': [], 'GET /building/draws': [],
      'GET /building/areas/a3/taken': [], 'GET /building/areas/a4/taken': [] })
    renderAt('/reservations?area=a4')

    expect(await screen.findByRole('heading', { name: 'Nova reserva' })).toBeInTheDocument()
    expect(await screen.findByRole('combobox', { name: 'Área' })).toHaveTextContent('Churrasqueira')
  })
})
