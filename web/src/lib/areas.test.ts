import { describe, expect, it } from 'vitest'
import type { CommonArea, Reservation } from '../api/types'
import { areaMessage, bodyOf, bookingSummary, draftOf, openBookings } from './areas'

const hall: CommonArea = {
  id: 'a1', name: 'Salão', hours: 'Todos os dias, das 9h às 22h', capacity: 60, needsBooking: true, rules: 'Som até as 22h.', photos: [],
  booking: { mode: 'Team', period: 'Shift', shifts: [{ name: 'Noite', start: '19:00', end: '23:00' }], link: '', notes: 'A chave fica na portaria.', needsApproval: false, maxPerMonth: 2 },
}

describe('the draft of an area', () => {
  it('starts from what is registered and goes back to the same body', () => {
    const draft = draftOf(hall)

    expect(draft).toEqual({
      name: 'Salão', hours: 'Todos os dias, das 9h às 22h', capacity: '60', rules: 'Som até as 22h.', mode: 'Team', period: 'Shift',
      shifts: [{ name: 'Noite', start: '19:00', end: '23:00' }], link: '', notes: 'A chave fica na portaria.', needsApproval: false, maxPerMonth: '2',
    })
    expect(bodyOf(draft)).toEqual({ name: hall.name, hours: hall.hours, capacity: 60, needsBooking: true, rules: hall.rules, booking: hall.booking })
  })

  it('of a new area is not booked, asks for approval and has one empty shift to fill', () => {
    expect(draftOf()).toEqual({
      name: '', hours: '', capacity: '', rules: '', mode: 'None', period: 'Day', shifts: [{ name: '', start: '', end: '' }], link: '', notes: '', needsApproval: true, maxPerMonth: '',
    })
    expect(bodyOf(draftOf())).toEqual({
      name: '', hours: '', capacity: null, needsBooking: false, rules: '',
      booking: { mode: 'None', period: 'Day', shifts: [], link: '', notes: '', needsApproval: true, maxPerMonth: null },
    })
  })

  it('of an area from before the ways of booking is booked with the team when it needed booking', () => {
    expect(draftOf({ ...hall, booking: undefined }).mode).toBe('Team')
    expect(draftOf({ ...hall, booking: undefined, needsBooking: false }).mode).toBe('None')
    expect(draftOf({ ...hall, capacity: null, booking: { ...hall.booking!, shifts: [], needsApproval: undefined, maxPerMonth: null } }))
      .toMatchObject({ capacity: '', shifts: [{ name: '', start: '', end: '' }], needsApproval: true, maxPerMonth: '' })
  })

  it('sends only what counts for the way the area is booked', () => {
    const typed = { ...draftOf(hall), link: 'https://portal.exemplo.test', capacity: '', maxPerMonth: '' }

    expect(bodyOf(typed).booking).toMatchObject({ link: '', maxPerMonth: null, shifts: hall.booking!.shifts })
    expect(bodyOf(typed).capacity).toBeNull()
    expect(bodyOf({ ...typed, period: 'Day' }).booking).toMatchObject({ shifts: [], notes: 'A chave fica na portaria.' })
    expect(bodyOf({ ...typed, mode: 'Elsewhere', maxPerMonth: '3' })).toMatchObject({ needsBooking: true, booking: { link: 'https://portal.exemplo.test', shifts: [], maxPerMonth: null } })
    expect(bodyOf({ ...typed, mode: 'None' })).toMatchObject({ needsBooking: false, booking: { link: '', notes: '', shifts: [] } })
  })
})

describe('how an area is booked, in one line', () => {
  it('says the period and whether the team confirms', () => {
    const team = (period: 'Day' | 'Shift', needsApproval?: boolean) => bookingSummary({ needsBooking: true, booking: { ...hall.booking!, period, needsApproval } })

    expect(team('Shift', false)).toBe('Reserva por turno, confirmada na hora')
    expect(team('Shift', true)).toBe('Reserva por turno, a equipe confirma')
    expect(team('Day', false)).toBe('Reserva para o dia todo, confirmada na hora')
    expect(team('Day')).toBe('Reserva para o dia todo, a equipe confirma')
  })

  it('says when there is no booking or it is made elsewhere', () => {
    expect(bookingSummary({ needsBooking: false, booking: hall.booking })).toBe('Não precisa de reserva')
    expect(bookingSummary({ needsBooking: true, booking: { ...hall.booking!, mode: 'Elsewhere' } })).toBe('Reserva em outro site')
    expect(bookingSummary({ needsBooking: true })).toBe('Reserva para o dia todo, a equipe confirma')
  })
})

describe('the bookings of an area that still stand', () => {
  const booking = (id: string, date: string, status: Reservation['status'], areaId = 'a1'): Reservation =>
    ({ id, areaId, areaName: 'Salão', userId: 'u1', date, shift: '', shiftHours: '', note: '', status, answer: '', createdAt: '', mine: false })

  it('are the ones that wait or are confirmed from today on, the nearest first', () => {
    const all = [
      booking('late', '2026-12-30', 'Confirmed'), booking('near', '2026-12-25', 'Pending'), booking('past', '2026-12-24', 'Confirmed'),
      booking('refused', '2026-12-26', 'Refused'), booking('cancelled', '2026-12-26', 'Cancelled'), booking('other', '2026-12-26', 'Confirmed', 'a2'),
    ]

    expect(openBookings('a1', all, '2026-12-25').map((r) => r.id)).toEqual(['near', 'late'])
    expect(openBookings('a3', all, '2026-12-25')).toEqual([])
  })
})

describe('what the resident receives about an area', () => {
  it('tells the hours, the capacity, how it is booked, the notes and the rules, in this order', () => {
    expect(areaMessage(draftOf(hall))).toEqual([
      'Horário: Todos os dias, das 9h às 22h',
      'Cabem 60 pessoas.',
      'Cada reserva vale um turno: Noite (19:00 às 23:00). Se estiver livre, já fica confirmada.',
      'Cada pessoa reserva no máximo 2 vezes por mês.',
      'A chave fica na portaria.',
      'Som até as 22h.',
    ])
  })

  it('follows the way of booking', () => {
    const draft = draftOf(hall)
    const booked = (change: Partial<typeof draft>) => areaMessage({ ...draft, hours: ' ', capacity: '', rules: '', notes: ' ', maxPerMonth: '', ...change })

    expect(booked({ period: 'Day', needsApproval: true, maxPerMonth: '1', capacity: '1' }))
      .toEqual(['Cabe 1 pessoa.', 'Cada reserva vale o dia todo. A equipe confirma o pedido.', 'Cada pessoa reserva no máximo 1 vez por mês.'])
    expect(booked({ shifts: [{ name: ' ', start: '', end: '' }] })).toEqual(['Cada reserva vale um turno. Se estiver livre, já fica confirmada.'])
    expect(booked({ shifts: [{ name: 'Tarde', start: '', end: '18:00' }, { name: ' Noite ', start: '19:00', end: '23:00' }] }))
      .toEqual(['Cada reserva vale um turno: Tarde, Noite (19:00 às 23:00). Se estiver livre, já fica confirmada.'])
    expect(booked({ mode: 'Elsewhere', link: ' https://portal.exemplo.test ', notes: 'Entre com o CPF.' })).toEqual(['A reserva é em outro site: https://portal.exemplo.test', 'Entre com o CPF.'])
    expect(booked({ mode: 'Elsewhere', link: '' })).toEqual(['A reserva é em outro site.'])
    expect(booked({ mode: 'None', notes: 'Fica de fora.' })).toEqual(['Não precisa reservar.'])
  })

  it('always tells how the area is booked, even with nothing else registered', () => {
    expect(areaMessage({ ...draftOf(), mode: 'Team', period: 'Day' })).toEqual(['Cada reserva vale o dia todo. A equipe confirma o pedido.'])
    expect(areaMessage({ ...draftOf(), mode: 'Elsewhere' })).toHaveLength(1)
    expect(areaMessage({ ...draftOf(hall), hours: '', capacity: '0', rules: '', mode: 'Team', period: 'Day', notes: '', maxPerMonth: '0', needsApproval: true })).toHaveLength(1)
  })
})
