import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { session } from '../../app/session/session'
import { fakeApi, me, renderAt, signIn } from '../../test/server'

const later = () => new Date(Date.now() + 3_600_000).toISOString()
const condos = [
  { id: 'c1', name: 'Residencial Jacarandá', createdAt: '2026-03-02T12:00:00Z', managers: ['Paula Souza'], people: 12, units: 40, aiSpentThisMonth: 37.5, aiCostPerAnswer: 0.4125 },
  { id: 'c2', name: 'Edifício Figueira', createdAt: '2026-11-20T12:00:00Z', managers: [], people: 0, units: 0, aiSpentThisMonth: 0, aiCostPerAnswer: null },
]

function signInAsAdmin() {
  session.set({ token: 'adm', expiresAt: later(), condoId: null, role: 'Admin' })
}

describe('administrator', () => {
  it('the code of an administrator opens the list of buildings, not a building', async () => {
    fakeApi({
      'GET /auth/options': { googleClientId: null, emailCode: true, appleClientId: null, facebookAppId: null },
      'POST /auth/request-code': () => ({ status: 202 }),
      'POST /auth/verify-code': () => ({ body: { token: 'adm', expiresAt: later(), condoId: null, role: 'Admin' } }),
      'GET /admin/condos': condos,
    })
    const user = userEvent.setup()
    renderAt('/units')

    await user.click(await screen.findByRole('button', { name: 'Receber um código por e-mail' }))
    await user.type(screen.getByLabelText('E-mail'), 'dona@servico.test')
    await user.click(screen.getByRole('button', { name: 'Receber código' }))
    await user.type(await screen.findByLabelText('Código'), '123456')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByRole('heading', { name: 'Prédios' })).toBeInTheDocument()
    expect(await screen.findByText('2 prédios')).toBeInTheDocument()
  })

  it('lists each building with manager, units and people', async () => {
    fakeApi({ 'GET /admin/condos': condos })
    signInAsAdmin()
    renderAt('/admin')

    const first = (await screen.findByRole('heading', { name: 'Residencial Jacarandá' })).closest('li')!
    expect(within(first).getByText(/Síndico: Paula Souza/)).toBeInTheDocument()
    expect(within(first).getByText(/desde 02\/03\/2026/)).toBeInTheDocument()
    expect(within(first).getByText('40')).toBeInTheDocument()
    expect(within(first).getByText('12')).toBeInTheDocument()
    const second = screen.getByRole('heading', { name: 'Edifício Figueira' }).closest('li')!
    expect(within(second).getByText(/Sem síndico/)).toBeInTheDocument()
  })

  it('shows what the AI cost each building this month and per question answered', async () => {
    fakeApi({ 'GET /admin/condos': condos })
    signInAsAdmin()
    renderAt('/admin')

    const first = (await screen.findByRole('heading', { name: 'Residencial Jacarandá' })).closest('li')!
    expect(within(first).getByText('IA no mês').nextSibling).toHaveTextContent('R$ 37,50')
    expect(within(first).getByText('Por dúvida respondida').nextSibling).toHaveTextContent('R$ 0,41')
    const second = screen.getByRole('heading', { name: 'Edifício Figueira' }).closest('li')!
    expect(within(second).getByText('IA no mês').nextSibling).toHaveTextContent('R$ 0,00')
    expect(within(second).getByText('Por dúvida respondida').nextSibling).toHaveTextContent('—')
  })

  it('an empty service invites to create the first building', async () => {
    fakeApi({ 'GET /admin/condos': [] })
    signInAsAdmin()
    renderAt('/admin')

    expect(await screen.findByText('Nenhum prédio ainda. Crie o primeiro.')).toBeInTheDocument()
  })

  it('creates a building with its manager and says so', async () => {
    const calls = fakeApi({
      'GET /admin/condos': condos,
      'POST /admin/condos': () => ({ status: 201, body: { condoId: 'c3' } }),
    })
    signInAsAdmin()
    const user = userEvent.setup()
    renderAt('/admin')

    await user.click(await screen.findByRole('button', { name: 'Novo prédio' }))
    await user.click(screen.getByRole('button', { name: 'Criar prédio' }))
    expect(await screen.findByText('Informe o nome do prédio.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'POST')).toBe(false)

    await user.type(screen.getByLabelText('Nome do prédio'), 'Edifício Araçá')
    await user.type(screen.getByLabelText('Nome do síndico'), 'Nova Síndica')
    await user.type(screen.getByLabelText('E-mail do síndico'), 'nova@predio.com')
    await user.click(screen.getByRole('button', { name: 'Criar prédio' }))

    expect(await screen.findByText('Edifício Araçá foi criado. O síndico entra com o e-mail informado.')).toBeInTheDocument()
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ condoName: 'Edifício Araçá', managerName: 'Nova Síndica', managerEmail: 'nova@predio.com' })
  })

  it('a refusal to create keeps the form open with the server message', async () => {
    fakeApi({
      'GET /admin/condos': condos,
      'POST /admin/condos': () => ({ status: 400, body: { title: 'Informe um e-mail válido.', error_code: 'identity.invalid_email' } }),
    })
    signInAsAdmin()
    const user = userEvent.setup()
    renderAt('/admin')

    await user.click(await screen.findByRole('button', { name: 'Novo prédio' }))
    await user.type(screen.getByLabelText('Nome do prédio'), 'Edifício Araçá')
    await user.type(screen.getByLabelText('Nome do síndico'), 'Nova Síndica')
    await user.type(screen.getByLabelText('E-mail do síndico'), 'nova@predio.com')
    await user.click(screen.getByRole('button', { name: 'Criar prédio' }))

    expect(await screen.findByText('Informe um e-mail válido.')).toBeInTheDocument()
    expect(screen.getByLabelText('Nome do prédio')).toHaveValue('Edifício Araçá')
  })

  it('enters a building as manager and comes back to the list', async () => {
    const calls = fakeApi({
      'GET /admin/condos': condos,
      'POST /admin/condos/c1/enter': () => ({ body: { token: 'dentro', expiresAt: later(), condoId: 'c1', role: 'Manager' } }),
      'GET /me': me('Manager'),
      'GET /dashboard': { units: 40, unitsWithoutResident: 3, residents: 12 },
    })
    signInAsAdmin()
    const user = userEvent.setup()
    renderAt('/admin')

    await user.click(await screen.findByRole('button', { name: 'Entrar em Residencial Jacarandá' }))

    expect(await screen.findByText('Você está neste prédio como administrador, com os poderes do síndico.')).toBeInTheDocument()
    expect(session.token()).toBe('dentro')
    expect(calls.some((c) => c.path === '/me')).toBe(true)

    await user.click(screen.getByRole('button', { name: 'Voltar aos condomínios' }))

    expect(await screen.findByRole('heading', { name: 'Prédios' })).toBeInTheDocument()
    expect(session.token()).toBe('adm')
    expect(session.cameFromAdmin()).toBe(false)
  })

  it('shows the server message when entering fails', async () => {
    fakeApi({
      'GET /admin/condos': condos,
      'POST /admin/condos/c2/enter': () => ({ status: 404, body: { title: 'Prédio não encontrado.', error_code: 'admin.condo_not_found' } }),
    })
    signInAsAdmin()
    const user = userEvent.setup()
    renderAt('/admin')

    await user.click(await screen.findByRole('button', { name: 'Entrar em Edifício Figueira' }))

    expect(await screen.findByText('Prédio não encontrado.')).toBeInTheDocument()
    expect(session.isAdmin()).toBe(true)
  })

  it('a building session never opens the administrator screen, and the other way round', async () => {
    const calls = fakeApi({ 'GET /me': me('Manager'), 'GET /admin/condos': condos })
    signIn()
    const first = renderAt('/admin')
    await waitFor(() => expect(calls.some((c) => c.path === '/me')).toBe(true))
    expect(screen.queryByRole('heading', { name: 'Prédios' })).not.toBeInTheDocument()
    expect(calls.some((c) => c.path === '/admin/condos')).toBe(false)
    first.unmount()

    signInAsAdmin()
    renderAt('/units')
    expect(await screen.findByRole('heading', { name: 'Prédios' })).toBeInTheDocument()
  })

  it('signing out as administrator ends the session', async () => {
    fakeApi({ 'GET /admin/condos': condos })
    signInAsAdmin()
    const user = userEvent.setup()
    renderAt('/admin')

    await user.click(await screen.findByRole('button', { name: 'Sair' }))

    expect(await screen.findByRole('heading', { name: 'Entrar no painel' })).toBeInTheDocument()
    expect(session.token()).toBeNull()
  })
})
