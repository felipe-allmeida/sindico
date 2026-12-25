import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { fakeApi, me, renderAt, signIn } from '../../test/server'

/** Draws the screen as on a phone: every media query of a narrow screen matches. */
async function onPhone(run: () => Promise<void>) {
  const wide = window.matchMedia
  window.matchMedia = (query: string) => ({ ...wide(query), matches: true })
  try {
    await run()
  } finally {
    window.matchMedia = wide
  }
}

describe('common areas', () => {
  const area = { id: 'a1', name: 'Coliving', hours: 'Todos os dias, das 8h às 22h', capacity: 20, needsBooking: true, rules: 'Sem som alto.' }
  const booking = (id: string, areaId: string, date: string, status: string) =>
    ({ id, areaId, areaName: 'Coliving', userId: 'u2', date, shift: '', shiftHours: '', note: '', status, answer: '', createdAt: '2026-01-01T12:00:00Z', mine: false })

  it('a resident sees the areas with their rules and the way to book, and cannot change them', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/areas': [area, { ...area, id: 'a2', name: 'Sala', hours: '', capacity: null, needsBooking: false, rules: '' }] })
    renderAt('/areas')

    expect(await screen.findByText('Todos os dias, das 8h às 22h')).toBeInTheDocument()
    expect(screen.getByText('20 pessoas')).toBeInTheDocument()
    expect(screen.getByText('Pelo dia inteiro')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Reservar' })).toHaveAttribute('href', '/reservations?area=a1')
    expect(screen.getByText('Sem som alto.')).toBeInTheDocument()
    expect(screen.getByText('Horário não informado')).toBeInTheDocument()
    expect(screen.getByText('Capacidade não informada')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Adicionar área' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Coliving' })).not.toBeInTheDocument()
  })

  it('the team opens an area by its whole card, which tells how it is booked and the next booking', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Staff'), 'GET /building/areas': [{ ...area, photos: [{ id: 'p1', fileName: 'sala.png' }, { id: 'p2', fileName: 'b.png' }] }],
      'GET /building/reservations': [booking('r2', 'a1', '2099-02-10', 'Confirmed'), booking('r1', 'a1', '2099-01-02', 'Pending'), booking('r0', 'a1', '2099-01-01', 'Cancelled'), booking('r3', 'a9', '2098-01-01', 'Confirmed')],
    })
    renderAt('/areas')

    const card = await screen.findByRole('link', { name: 'Coliving' })
    expect(card).toHaveAttribute('href', '/areas/a1')
    expect(await within(card).findByText('Reserva para o dia todo, a equipe confirma. Próxima em 02/01')).toBeInTheDocument()
    expect(within(card).queryByText('Sem som alto.')).not.toBeInTheDocument()
    // The card is one link, so its cover has nothing else to press.
    expect(screen.queryByRole('button', { name: 'Foto 1 de 2' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Adicionar área' })).toHaveAttribute('href', '/areas/new')
  })

  it('each area tells how it stands now and its hours day by day, to the team and to a resident', async () => {
    const week = (['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'] as const).map((day) => ({ day, opens: '09:00', closes: '22:00' }))
    const areas = [
      { ...area, schedule: week, status: { state: 'Open', at: '22:00' } },
      { ...area, id: 'a2', name: 'Quadra', schedule: [{ day: 'Saturday', opens: '18:00', closes: '23:30' }], status: { state: 'OpensLater', at: '18:00' } },
      { ...area, id: 'a3', name: 'Piscina', schedule: week, status: { state: 'ClosedToday', at: null } },
      { ...area, id: 'a4', name: 'Academia', schedule: [], status: { state: 'MissingHours', at: null } },
    ]
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/areas': areas })
    renderAt('/areas')

    expect(await screen.findByText('Aberta até 22h')).toBeInTheDocument()
    expect(screen.getByText('Abre às 18h')).toBeInTheDocument()
    expect(screen.getByText('Fechada hoje')).toBeInTheDocument()
    expect(screen.getByText('Falta o horário')).toBeInTheDocument()
    expect(screen.getAllByText('Seg a sex, das 9h às 22h')).toHaveLength(2)
    expect(screen.getByText('Sáb, das 18h às 23h30')).toBeInTheDocument()
    // Only the area that has no day told keeps the hours written as a text.
    expect(screen.getAllByText('Todos os dias, das 8h às 22h')).toHaveLength(1)
  })

  it('on a phone each area of the team is a row with how it is booked', async () => {
    await onPhone(async () => {
      signIn()
      fakeApi({ 'GET /me': me('Manager'), 'GET /building/areas': [{ ...area, status: { state: 'Open', at: '22:00' } }], 'GET /building/reservations': [] })
      renderAt('/areas')

      const row = await screen.findByRole('link', { name: 'Coliving' })
      expect(within(row).getByText('Reserva para o dia todo, a equipe confirma')).toBeInTheDocument()
      expect(within(row).getByText('Aberta até 22h')).toBeInTheDocument()
      expect(within(row).getByText('Sem foto ainda')).toBeInTheDocument()
      expect(screen.queryByText('Todos os dias, das 8h às 22h')).not.toBeInTheDocument()
    })
  })

  it('on a phone a resident keeps the cards, which hold all they are told', async () => {
    await onPhone(async () => {
      signIn()
      fakeApi({ 'GET /me': me('Resident'), 'GET /building/areas': [area] })
      renderAt('/areas')

      expect(await screen.findByText('Todos os dias, das 8h às 22h')).toBeInTheDocument()
      expect(screen.getByText('Sem som alto.')).toBeInTheDocument()
    })
  })

  it('an area with several photos shows one at a time to a resident and an area without any says so', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/areas': [{ ...area, photos: [{ id: 'p1', fileName: 'a.png' }, { id: 'p2', fileName: 'b.png' }] }, { ...area, id: 'a2', name: 'Bar 2' }] })
    renderAt('/areas')

    expect(await screen.findByRole('button', { name: 'Foto 1 de 2' })).toHaveAttribute('aria-current', 'true')
    await userEvent.setup().click(screen.getByRole('button', { name: 'Foto 2 de 2' }))
    expect(screen.getByRole('button', { name: 'Foto 2 de 2' })).toHaveAttribute('aria-current', 'true')
    expect(screen.getByText('Sem foto ainda')).toBeInTheDocument()
  })

  it('says when there is no area yet and when the list did not come', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Staff'), 'GET /building/areas': [], 'GET /building/reservations': [] })
    const first = renderAt('/areas')
    expect(await screen.findByText('Nenhuma área comum ainda.')).toBeInTheDocument()
    first.unmount()

    fakeApi({ 'GET /me': me('Staff'), 'GET /building/areas': () => ({ status: 500, body: { title: 'Falhou.', error_code: 'building.test' } }), 'GET /building/reservations': [] })
    renderAt('/areas')
    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument())
  })
})
