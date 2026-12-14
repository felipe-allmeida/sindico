import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { fakeApi, me, renderAt, signIn } from '../../test/server'

describe('common areas', () => {
  const area = { id: 'a1', name: 'Coliving', hours: 'Todos os dias, das 8h às 22h', capacity: 20, needsBooking: true, rules: 'Sem som alto.' }

  it('a resident sees the areas and cannot change them', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/areas': [area] })
    renderAt('/areas')

    expect(await screen.findByText('Todos os dias, das 8h às 22h')).toBeInTheDocument()
    expect(screen.getByText('20 pessoas')).toBeInTheDocument()
    expect(screen.getByText('Pelo dia inteiro')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Adicionar área' })).not.toBeInTheDocument()
  })

  it('the team sees the photo of an area on its card and edits the area on its own page', async () => {
    signIn()
    const withPhoto = { ...area, photos: [{ id: 'p1', fileName: 'sala.png' }] }
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /building/areas': [withPhoto],
      'POST /building/areas/a1/photos': withPhoto, 'DELETE /building/areas/a1/photos/p1': () => ({ status: 204 }),
      'PUT /building/areas/a1/remove': () => ({ status: 204 }),
    })
    const user = userEvent.setup()
    renderAt('/areas')

    expect(await screen.findByText('Todos os dias, das 8h às 22h')).toBeInTheDocument()
    expect(screen.queryByText('Adicionar fotos')).not.toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Editar Coliving' }))

    expect(await screen.findByText('Até 6 fotos. A assistente envia no WhatsApp para quem perguntar da área.')).toBeInTheDocument()
    expect(screen.getByLabelText('Nome')).toHaveValue('Coliving')
    await user.upload(screen.getByLabelText('Adicionar fotos de Coliving'), new File(['x'], 'mesa.jpg', { type: 'image/jpeg' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.path === '/building/areas/a1/photos')).toBe(true))
    await user.click(screen.getByRole('button', { name: 'Remover foto sala.png' }))
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Sim, remover' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'DELETE' && c.path === '/building/areas/a1/photos/p1')).toBe(true))

    await user.click(screen.getByRole('button', { name: 'Remover Coliving' }))
    await user.click(screen.getByRole('button', { name: 'Sim, remover' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'PUT' && c.path === '/building/areas/a1/remove')).toBe(true))
  })

  it('an area with several photos shows one at a time and an area without any says so', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/areas': [{ ...area, photos: [{ id: 'p1', fileName: 'a.png' }, { id: 'p2', fileName: 'b.png' }] }, { ...area, id: 'a2', name: 'Bar 2' }] })
    renderAt('/areas')

    expect(await screen.findByRole('button', { name: 'Foto 1 de 2' })).toHaveAttribute('aria-current', 'true')
    await userEvent.setup().click(screen.getByRole('button', { name: 'Foto 2 de 2' }))
    expect(screen.getByRole('button', { name: 'Foto 2 de 2' })).toHaveAttribute('aria-current', 'true')
    expect(screen.getByText('Sem foto ainda')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Editar Coliving' })).not.toBeInTheDocument()
  })

  it('a resident cannot open the page that edits an area', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/areas': [area] })
    renderAt('/areas/a1')

    expect(await screen.findByText('Você não tem permissão para isso.')).toBeInTheDocument()
    expect(screen.queryByLabelText('Nome')).not.toBeInTheDocument()
  })

  it('the team adds an area and is told when the name is missing', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Staff'), 'GET /building/areas': [], 'POST /building/areas': () => ({ status: 201, body: area }) })
    const user = userEvent.setup()
    renderAt('/areas')

    expect(await screen.findByText('Nenhuma área comum ainda.')).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Adicionar área' }))
    await user.click(await screen.findByRole('button', { name: 'Salvar' }))
    expect(await screen.findByText('Informe o nome da área.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'POST')).toBe(false)

    await user.type(screen.getByLabelText('Nome'), 'Coliving')
    await user.type(screen.getByLabelText('Horário'), 'Das 8h às 22h')
    await user.type(screen.getByLabelText('Capacidade'), '20')
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ name: 'Coliving', hours: 'Das 8h às 22h', capacity: 20, needsBooking: false, rules: '', booking: { mode: 'None', period: 'Day', shifts: [], link: '', notes: '', needsApproval: true, maxPerMonth: null } }))
  })
})
