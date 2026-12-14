import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { fakeApi, me, renderAt, signIn } from '../../test/server'

describe('building information', () => {
  const internet = { id: 'i1', topic: 'internet', title: 'Internet e TV', text: 'Vivo e Claro.', updatedAt: '2026-12-08T18:00:00Z' }
  const locksmith = { id: 'i2', topic: null, title: 'Chaveiro', text: 'Na esquina, 24h.', updatedAt: '2026-12-08T18:00:00Z' }

  it('a resident sees only what was filled in and cannot change it', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/info': [internet, locksmith] })
    renderAt('/info')

    expect(await screen.findByText('Vivo e Claro.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Internet e TV' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Chaveiro' })).toBeInTheDocument()
    expect(screen.queryByText('Horário de silêncio')).not.toBeInTheDocument()
    expect(screen.queryByText(/assuntos preenchidos/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Adicionar informação' })).not.toBeInTheDocument()
  })

  it('the team sees every topic with what is missing and fills one in', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /building/info': [internet],
      'PUT /building/info/topics/quiet_hours': { id: 'i3', topic: 'quiet_hours', title: 'Horário de silêncio', text: 'Das 22h às 8h.', updatedAt: '2026-12-08T18:00:00Z' },
    })
    const user = userEvent.setup()
    renderAt('/info')

    expect(await screen.findByText('1 de 20 assuntos preenchidos')).toBeInTheDocument()
    expect(screen.getByLabelText('Internet e TV')).toHaveValue('Vivo e Claro.')
    expect(screen.getAllByText('Falta preencher')).toHaveLength(19)
    expect(screen.getByText('Qual é o horário de silêncio?')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Salvar Horário de silêncio' })).not.toBeInTheDocument()

    await user.type(screen.getByLabelText('Horário de silêncio'), 'Das 22h às 8h.')
    await user.click(screen.getByRole('button', { name: 'Salvar Horário de silêncio' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ title: 'Horário de silêncio', text: 'Das 22h às 8h.' }))
  })

  it('the team adds, and removes, an item only this building has', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /building/info': [locksmith],
      'POST /building/info': () => ({ status: 201, body: locksmith }), 'PUT /building/info/i2/remove': () => ({ status: 204 }),
    })
    const user = userEvent.setup()
    renderAt('/info')

    expect(await screen.findByText('Na esquina, 24h.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Adicionar informação' }))
    expect(await screen.findByText('Informe o título e a informação.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'POST')).toBe(false)

    await user.type(screen.getByLabelText('Nova informação'), 'Farmácia')
    await user.type(screen.getByLabelText('O que informar'), 'Na quadra ao lado.')
    await user.click(screen.getByRole('button', { name: 'Adicionar informação' }))
    await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ title: 'Farmácia', text: 'Na quadra ao lado.' }))

    await user.click(screen.getByRole('button', { name: 'Remover Chaveiro' }))
    expect(calls.some((c) => c.path === '/building/info/i2/remove')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Sim, remover' }))
    await waitFor(() => expect(calls.some((c) => c.path === '/building/info/i2/remove')).toBe(true))
  })
})
