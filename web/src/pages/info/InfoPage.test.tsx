import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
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

describe('brand on the report, in the building information', () => {
  const logo = { id: 'l2', fileName: 'marca.png', contentType: 'image/png', size: 2048 }

  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:logo')
  })

  it('the manager names the company, sends a logo and removes it', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Manager'), 'GET /building/info': [], 'GET /service/brand': { name: null, logo: null },
      'PUT /service/brand': { name: 'Gestão Prime', logo: null },
      'POST /service/brand/logo': { name: 'Gestão Prime', logo }, 'GET /service/brand/logo/l2': {},
      'DELETE /service/brand/logo': { name: 'Gestão Prime', logo: null },
    })
    const user = userEvent.setup()
    renderAt('/info')

    const card = (await screen.findByRole('heading', { name: 'Marca no relatório' })).closest('section') as HTMLElement
    expect(within(card).getByRole('link', { name: 'Ver o relatório' })).toHaveAttribute('href', '/report')
    expect(await within(card).findByText('Nenhum logotipo ainda.')).toBeInTheDocument()
    expect(within(card).queryByRole('button', { name: 'Salvar o nome' })).not.toBeInTheDocument()

    await user.type(within(card).getByLabelText('Nome da empresa ou do síndico'), '  Gestão Prime ')
    await user.click(within(card).getByRole('button', { name: 'Salvar o nome' }))
    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ name: '  Gestão Prime ' }))
    expect(await within(card).findByText('Salvo')).toBeInTheDocument()

    await user.upload(within(card).getByLabelText('Enviar um logotipo'), new File(['png'], 'marca.png', { type: 'image/png' }))
    await waitFor(() => expect(calls.find((c) => c.method === 'POST')).toMatchObject({ path: '/service/brand/logo', body: { file: 'marca.png' } }))
    expect(await within(card).findByRole('img', { name: 'Logotipo' })).toHaveAttribute('src', 'blob:logo')
    expect(within(card).getByLabelText('Trocar o logotipo')).toBeInTheDocument()

    await user.click(within(card).getByRole('button', { name: 'Remover o logotipo' }))
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false)
    await user.click(within(card).getByRole('button', { name: 'Sim, remover' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'DELETE' && c.path === '/service/brand/logo')).toBe(true))
    expect(await within(card).findByText('Nenhum logotipo ainda.')).toBeInTheDocument()
  })

  it('a refused logo says why and keeps the brand', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Manager'), 'GET /building/info': [], 'GET /service/brand': { name: 'Gestão Prime', logo: null },
      'POST /service/brand/logo': () => ({ status: 400, body: { title: 'Envie uma imagem JPG, PNG ou WebP.', error_code: 'service.logo_type_not_allowed' } }),
    })
    const user = userEvent.setup({ applyAccept: false })
    renderAt('/info')

    const card = (await screen.findByRole('heading', { name: 'Marca no relatório' })).closest('section') as HTMLElement
    expect(await within(card).findByLabelText('Nome da empresa ou do síndico')).toHaveValue('Gestão Prime')
    await user.upload(within(card).getByLabelText('Enviar um logotipo'), new File(['%PDF'], 'marca.pdf', { type: 'application/pdf' }))

    expect(await within(card).findByText('Envie uma imagem JPG, PNG ou WebP.')).toBeInTheDocument()
    expect(within(card).getByText('Nenhum logotipo ainda.')).toBeInTheDocument()
  })

  it('only the manager sees it', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Staff'), 'GET /building/info': [] })
    renderAt('/info')

    expect(await screen.findByText('0 de 20 assuntos preenchidos')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Marca no relatório' })).not.toBeInTheDocument()
    expect(calls.some((c) => c.path === '/service/brand')).toBe(false)
  })
})
