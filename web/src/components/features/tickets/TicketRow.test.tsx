import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Ticket, TicketLine } from '../../../api/types'
import { TicketRow } from './TicketRow'

const hour = 3_600_000

function ticket(overrides: Partial<Ticket> = {}): Ticket {
  return {
    id: 't1', number: 41, subject: 'Vazamento na garagem', category: 'Maintenance', status: 'Open', openedByUserId: 'u2',
    openedAt: new Date(Date.now() - 3 * hour).toISOString(), responseDueAt: new Date(Date.now() + hour).toISOString(), firstResponseAt: null, resolvedAt: null,
    responseState: 'Running', urgent: false, alertedAt: null, ...overrides,
  }
}

function line(overrides: Partial<Ticket> = {}, rest: Partial<TicketLine> = {}): TicketLine {
  const of = ticket(overrides)
  return {
    ticket: of, openerName: 'Bruno Reis', units: [{ part: '', block: 'B', number: '102' }],
    lastMessage: { fromTeam: false, mine: false, authorName: null, excerpt: 'Continua pingando.', at: of.openedAt }, ...rest,
  }
}

function row(props: Partial<Parameters<typeof TicketRow>[0]> = {}) {
  render(<MemoryRouter><ul><TicketRow line={line()} {...props} /></ul></MemoryRouter>)
  return screen.getByRole('link', { name: /Vazamento na garagem/ })
}

describe('TicketRow', () => {
  // The deadline is told by the hour when it is today: the clock stays at midday in the building's time zone,
  // whatever the hour the tests run at.
  beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-12-10T15:00:00Z')) })
  afterEach(() => { vi.useRealTimers() })

  it('shows the team who opened it, the unit, the last message and until when to answer, in a row that opens it', () => {
    const link = row({ team: true })

    expect(link).toHaveAttribute('href', '/tickets/t1')
    expect(link).toHaveTextContent('BR')
    expect(link).toHaveTextContent('B 102 · Continua pingando.')
    expect(link).toHaveTextContent('até 13h00')
    expect(within(link).getByRole('img', { name: 'Sem resposta' })).toBeInTheDocument()
    expect(link).not.toHaveAttribute('aria-current')
  })

  it('keeps the filters of the list in the address and marks the request open beside it', () => {
    const link = row({ to: '/tickets/t1?status=Open', selected: true })

    expect(link).toHaveAttribute('href', '/tickets/t1?status=Open')
    expect(link).toHaveAttribute('aria-current', 'page')
  })

  it('says to who opened it that the request waits, without initials and without a unit', () => {
    const link = row({ line: line({}, { openerName: null, units: [] }) })

    expect(within(link).getByRole('img', { name: 'Aguardando resposta' })).toBeInTheDocument()
    expect(link).toHaveTextContent(/^Vazamento na garagemContinua pingando\.até 13h00$/)
  })

  it('says since when a request is late, and since which day when it was not today', () => {
    const today = row({ team: true, line: line({ responseState: 'Overdue', responseDueAt: new Date(Date.now() - 2 * hour).toISOString() }) })
    expect(today).toHaveTextContent('venceu 10h00')
    expect(within(today).getByRole('img', { name: 'Atrasado' })).toBeInTheDocument()

    render(<MemoryRouter><ul><TicketRow line={line({ subject: 'Portão', responseState: 'Overdue', responseDueAt: '2026-12-08T15:00:00Z' })} /></ul></MemoryRouter>)
    expect(screen.getByRole('link', { name: /Portão/ })).toHaveTextContent('venceu 08/12')
  })

  it('an urgent request says so before anything else, until it is resolved', () => {
    const urgent = row({ team: true, line: line({ urgent: true, responseState: 'Overdue' }) })
    expect(within(urgent).getByRole('img', { name: 'Urgente' })).toBeInTheDocument()

    render(<MemoryRouter><ul><TicketRow line={line({ subject: 'Portão', urgent: true, status: 'Resolved', resolvedAt: '2026-12-09T15:00:00Z', responseState: 'Late' })} /></ul></MemoryRouter>)
    const resolved = screen.getByRole('link', { name: /Portão/ })
    expect(within(resolved).getByRole('img', { name: 'Resolvido' })).toBeInTheDocument()
    expect(resolved).toHaveTextContent('09/12')
    expect(resolved).not.toHaveTextContent('venceu')
  })

  it('an answered request shows who of the team wrote last and when, in place of the deadline', () => {
    const answered = { status: 'Answered', responseState: 'OnTime', firstResponseAt: new Date(Date.now() - hour).toISOString() } as const
    const mine = row({ team: true, line: line(answered, { lastMessage: { fromTeam: true, mine: true, authorName: 'Paula', excerpt: 'Técnico agendado.', at: new Date(Date.now() - hour).toISOString() } }) })

    expect(mine).toHaveTextContent('B 102 · Você: Técnico agendado.')
    expect(mine).toHaveTextContent('11h00')
    expect(mine).not.toHaveTextContent('até')
    expect(within(mine).getByRole('img', { name: 'Respondido' })).toBeInTheDocument()

    render(<MemoryRouter><ul><TicketRow team line={line({ ...answered, subject: 'Portão' }, { lastMessage: { fromTeam: true, mine: false, authorName: 'Paula', excerpt: 'Feito.', at: '2026-12-10T14:00:00Z' } })} /></ul></MemoryRouter>)
    expect(screen.getByRole('link', { name: /Portão/ })).toHaveTextContent('Paula: Feito.')
    render(<MemoryRouter><ul><TicketRow line={line({ ...answered, subject: 'Boleto' }, { units: [], lastMessage: { fromTeam: true, mine: false, authorName: null, excerpt: 'Feito.', at: '2026-12-10T14:00:00Z' } })} /></ul></MemoryRouter>)
    expect(screen.getByRole('link', { name: /Boleto/ })).toHaveTextContent('Equipe: Feito.')
  })

  it('a dot tells the team that the person wrote again after the answer, and tells nothing to the person', () => {
    const again = { firstResponseAt: new Date(Date.now() - hour).toISOString(), responseState: 'OnTime' } as const
    expect(row({ team: true, line: line(again) })).toHaveTextContent('Escreveu de novo depois da resposta')

    render(<MemoryRouter><ul><TicketRow line={line({ ...again, subject: 'Portão' })} /></ul></MemoryRouter>)
    expect(screen.getByRole('link', { name: /Portão/ })).not.toHaveTextContent('Escreveu de novo')
    render(<MemoryRouter><ul><TicketRow team line={line({ subject: 'Boleto' })} /></ul></MemoryRouter>)
    expect(screen.getByRole('link', { name: /Boleto/ })).not.toHaveTextContent('Escreveu de novo')
  })
})
