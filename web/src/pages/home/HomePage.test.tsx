import { screen } from '@testing-library/react'
import { describe, expect, it, beforeEach, vi } from 'vitest'
import type { Notice, Obligation, Obligations, Survey } from '../../api/types'
import { todayISO } from '../../lib/dates'
import { fakeApi, me, renderAt, signIn } from '../../test/server'

const today = todayISO()

const shift = (days: number) => new Date(Date.parse(`${today}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10)

function obligation(overrides: Partial<Obligation> = {}): Obligation {
  return {
    id: 'o1', title: 'Laudo do elevador', category: 'Inspection', dueDate: shift(-10), recurrenceMonths: 12, notes: '', state: 'Overdue',
    lastDoneOn: null, cancelReason: null, completions: [], ...overrides,
  }
}

function obligations(items: Obligation[], counts: Partial<Obligations> = {}): Obligations {
  return { open: items.filter((o) => o.state !== 'Closed').length, overdue: 1, dueSoon: 1, items, ...counts }
}

const notice = (id: string, title: string, body = 'Quinta, das 9h às 12h.'): Notice => ({ id, title, body, publishedAt: new Date().toISOString() })

function survey(overrides: Partial<Survey> = {}): Survey {
  return { id: 's1', title: 'Pesquisa de dezembro', openedAt: '2026-12-01T12:00:00Z', closedAt: null, answers: 0, myScore: null, myComment: null, result: null, ...overrides }
}

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:photo')
})

const summary = { month: '2026-12', targetHours: 4, opened: 5, onTime: 2, late: 1, running: 1, overdue: 1, onTimePercent: 50 }

describe('building on the home screen', () => {
  it('shows the latest three notices and how the obligations stand', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Resident'), 'GET /my/units': [],
      'GET /building/notices': [notice('n1', 'Falta de água'), notice('n2', 'Dedetização'), notice('n3', 'Assembleia'), notice('n4', 'Aviso antigo')],
      'GET /building/obligations': obligations([obligation()], { open: 5, overdue: 2, dueSoon: 0 }),
    })
    renderAt('/')

    expect(await screen.findByText('Falta de água')).toBeInTheDocument()
    expect(screen.getByText('Assembleia')).toBeInTheDocument()
    expect(screen.queryByText('Aviso antigo')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver todos os avisos' })).toHaveAttribute('href', '/notices')
    expect(await screen.findByText('2 obrigações vencidas.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver obrigações' })).toHaveAttribute('href', '/obligations')
    for (const [name, href] of [['Avisos', '/notices'], ['Obrigações', '/obligations'], ['Documentos', '/documents']] as const)
      expect(screen.getByRole('link', { name })).toHaveAttribute('href', href)
  })

  it('shows no notices card when there is none', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /my/units': [], 'GET /building/notices': [], 'GET /building/obligations': obligations([], { overdue: 0, dueSoon: 0 }) })
    renderAt('/')

    expect(await screen.findByText('Nenhuma obrigação cadastrada ainda.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Ver todos os avisos' })).not.toBeInTheDocument()
  })
})

describe('survey on the home screen', () => {
  it('invites a resident who has not answered the open survey', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /my/units': [], 'GET /service/surveys': [survey()] })
    renderAt('/')

    expect(await screen.findByText('"Pesquisa de dezembro" espera a sua resposta. Leva um minuto.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Responder a pesquisa' })).toHaveAttribute('href', '/survey')
  })

  it('does not invite who already answered, nor the team that is being evaluated', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /my/units': [], 'GET /service/surveys': [survey({ myScore: 4 })] })
    const first = renderAt('/')
    await screen.findByText('Você não está vinculado a uma unidade deste condomínio.')
    expect(screen.queryByText('Pesquisa de satisfação aberta')).not.toBeInTheDocument()
    first.unmount()

    const calls = fakeApi({ 'GET /me': me('Staff'), 'GET /my/units': [], 'GET /service/surveys': [survey()] })
    renderAt('/')
    await screen.findByText('Você não está vinculado a uma unidade deste condomínio.')
    expect(screen.queryByText('Pesquisa de satisfação aberta')).not.toBeInTheDocument()
    expect(calls.some((c) => c.path === '/service/surveys')).toBe(false)
  })
})

describe('response commitment on the home screen', () => {
  it('shows the percent of the month and what is late, to a resident too', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /my/units': [], 'GET /tickets/summary': summary })
    renderAt('/')

    expect(await screen.findByText('50%')).toBeInTheDocument()
    expect(screen.getByText('2 de 4 chamados respondidos em até 4 horas úteis.')).toBeInTheDocument()
    expect(screen.getByText('1 atrasado sem resposta.')).toBeInTheDocument()
    expect(screen.getByText('1 aguardando, ainda no prazo.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Meus chamados' })).toHaveAttribute('href', '/tickets')
  })

  it('shows a dash while no request has been judged', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Resident'), 'GET /my/units': [],
      'GET /tickets/summary': { ...summary, opened: 0, onTime: 0, late: 0, running: 0, overdue: 0, onTimePercent: null },
    })
    renderAt('/')

    expect(await screen.findByText('—')).toBeInTheDocument()
    expect(screen.getByText('Nenhum chamado chegou ao prazo neste mês ainda.')).toBeInTheDocument()
    expect(screen.queryByText(/sem resposta/)).not.toBeInTheDocument()
  })
})
