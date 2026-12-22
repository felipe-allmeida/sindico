import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { BuildingProfile, CatalogItem, Obligations } from '../../api/types'
import { fakeApi, me, renderAt, signIn } from '../../test/server'

function item(overrides: Partial<CatalogItem> = {}): CatalogItem {
  return {
    key: 'general-assembly', title: 'Assembleia geral ordinária', category: 'Assembly', recurrenceMonths: 12, leadDays: 45, source: 'Law',
    basis: 'Código Civil, art. 1.350', stage: 'Recurring', requires: [], applies: true, chosenByDefault: true, inAgenda: false,
    cancelReason: null, ...overrides,
  }
}

const noProfile: BuildingProfile = { hasElevator: false, hasPipedGas: false, hasGenerator: false, hasPool: false, hasOwnStaff: false, onboarded: false }

/** The catalog as the API answers it, with the elevator report applying only to a building with an elevator. */
function catalog(profile: BuildingProfile): CatalogItem[] {
  return [
    item(),
    item({ key: 'building-insurance', title: 'Seguro do prédio', category: 'Insurance', basis: 'Código Civil, art. 1.346', leadDays: 60 }),
    item({ key: 'elevator-ria', title: 'Relatório de inspeção do elevador (RIA)', category: 'Inspection', source: 'Standard', basis: 'ABNT NBR 16083', requires: ['Elevator'], applies: profile.hasElevator, chosenByDefault: profile.hasElevator }),
    item({ key: 'fire-permit', title: 'Alvará dos bombeiros (APPCI)', category: 'License', recurrenceMonths: 60, inAgenda: true, basis: 'LC 14.376/2013 (RS)' }),
    item({ key: 'gate-intercom', title: 'Manutenção do portão e do interfone', category: 'Maintenance', source: 'Practice', basis: 'Boa prática', chosenByDefault: false, cancelReason: 'O prédio não tem portão.' }),
    item({ key: 'setup-convention', title: 'Registrar a convenção no cartório', category: 'Other', recurrenceMonths: 0, stage: 'Setup', chosenByDefault: false, basis: 'Código Civil, art. 1.333' }),
  ]
}

const empty: Obligations = { open: 0, overdue: 0, dueSoon: 0, pending: 0, items: [] }

/** A fake API whose catalog follows the profile saved last. */
function api() {
  let profile = noProfile
  return fakeApi({
    'GET /me': me('Manager'),
    'GET /building/profile': () => ({ body: profile }),
    'PUT /building/profile': (body) => { profile = body as BuildingProfile; return { body: profile } },
    'GET /building/obligations/catalog': () => ({ body: catalog(profile) }),
    'POST /building/obligations/catalog': (body) => ({ body: (body as { keys: string[] }).keys.map((key) => ({ id: key })) }),
    'GET /building/obligations': empty,
  })
}

const checkbox = (name: string) => screen.getByRole('checkbox', { name })

describe('obligation catalog', () => {
  it('asks what the building has, and the answers pick the items', async () => {
    signIn()
    const calls = api()
    const user = userEvent.setup()
    renderAt('/obligations/catalog')

    expect(await screen.findByText('Confira a lista com o responsável técnico do prédio. Os prazos partem da lei de Porto Alegre e do Rio Grande do Sul.')).toBeInTheDocument()
    const has = (await screen.findByRole('heading', { name: 'O prédio tem' })).closest('section')!
    expect(within(has).getAllByRole('checkbox').map((c) => (c as HTMLInputElement).checked)).toEqual([false, false, false, false, false])
    expect(within(has).getByRole('checkbox', { name: 'Funcionários próprios' })).toBeInTheDocument()
    expect(screen.queryByText('Relatório de inspeção do elevador (RIA)')).not.toBeInTheDocument()

    await user.click(within(has).getByRole('checkbox', { name: 'Elevador' }))
    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ ...noProfile, hasElevator: true }))
    expect(await screen.findByRole('checkbox', { name: 'Relatório de inspeção do elevador (RIA)' })).toBeChecked()
  })

  it('groups the items, leaves the setup ones unmarked and says what is already in the agenda or was cancelled', async () => {
    signIn()
    api()
    renderAt('/obligations/catalog')

    const recurring = (await screen.findByRole('heading', { name: 'Recorrentes' })).closest('section')!
    const setup = screen.getByRole('heading', { name: 'Instalação (prédio recém-entregue)' }).closest('section')!
    expect(within(recurring).getByRole('checkbox', { name: 'Assembleia geral ordinária' })).toBeChecked()
    expect(within(setup).getByRole('checkbox', { name: 'Registrar a convenção no cartório' })).not.toBeChecked()

    const insurance = within(recurring).getByText('Seguro do prédio').closest('li')!
    expect(within(insurance).getByText('Lei')).toBeInTheDocument()
    expect(within(insurance).getByText('Código Civil, art. 1.346')).toBeInTheDocument()
    expect(within(insurance).getByText('Todo ano')).toBeInTheDocument()

    const permit = within(recurring).getByText('Alvará dos bombeiros (APPCI)').closest('li')!
    expect(within(permit).queryByRole('checkbox')).not.toBeInTheDocument()
    expect(within(permit).getByText('Já está na agenda')).toBeInTheDocument()

    const gate = within(recurring).getByText('Manutenção do portão e do interfone').closest('li')!
    expect(within(gate).getByRole('checkbox')).not.toBeChecked()
    expect(within(gate).getByText('Cancelado: O prédio não tem portão.')).toBeInTheDocument()
    expect(within(gate).getByText('Recomendação')).toBeInTheDocument()
  })

  it('adds the marked items to the agenda and goes back to the deadlines', async () => {
    signIn()
    const calls = api()
    const user = userEvent.setup()
    renderAt('/obligations/catalog')

    await user.click(await screen.findByRole('checkbox', { name: 'Manutenção do portão e do interfone' }))
    await user.click(checkbox('Seguro do prédio'))
    await user.click(screen.getByRole('button', { name: 'Adicionar 2 à agenda' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ keys: ['general-assembly', 'gate-intercom'] }))
    expect(await screen.findByRole('tab', { name: /^Prazos/ })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('status')).toHaveTextContent('2 prazos adicionados à agenda.')
  })

  it('refuses to add nothing', async () => {
    signIn()
    const calls = api()
    const user = userEvent.setup()
    renderAt('/obligations/catalog')

    await user.click(await screen.findByRole('checkbox', { name: 'Assembleia geral ordinária' }))
    await user.click(checkbox('Seguro do prédio'))
    await user.click(screen.getByRole('button', { name: 'Adicionar 0 à agenda' }))

    expect(await screen.findByText('Escolha ao menos um prazo.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'POST')).toBe(false)
  })

  it('is only for the team', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Resident') })
    renderAt('/obligations/catalog')

    expect(await screen.findByText('Só a equipe monta a agenda do prédio.')).toBeInTheDocument()
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
    expect(calls.map((c) => c.path)).toEqual(expect.not.arrayContaining(['/building/profile', '/building/obligations/catalog']))
  })
})

describe('obligation catalog when nothing was left to add', () => {
  it('says that no deadline was added', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Manager'), 'GET /building/profile': noProfile, 'GET /building/obligations/catalog': catalog(noProfile),
      'POST /building/obligations/catalog': [], 'GET /building/obligations': empty,
    })
    const user = userEvent.setup()
    renderAt('/obligations/catalog')

    await user.click(await screen.findByRole('button', { name: 'Adicionar 2 à agenda' }))
    expect(await screen.findByRole('status')).toHaveTextContent('0 prazos adicionados à agenda.')
  })
})
