import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Ticket } from '../../../api/types'
import { TicketRow } from './TicketRow'

const hour = 3_600_000

function ticket(overrides: Partial<Ticket> = {}): Ticket {
  return {
    id: 't1', number: 41, subject: 'Vazamento na garagem', category: 'Maintenance', status: 'Open', openedByUserId: 'u2',
    openedAt: new Date(Date.now() - 3 * hour).toISOString(), responseDueAt: new Date(Date.now() + hour).toISOString(), firstResponseAt: null, resolvedAt: null,
    responseState: 'Running', urgent: false, alertedAt: null, ...overrides,
  }
}

function row(props: Partial<Parameters<typeof TicketRow>[0]> = {}) {
  render(<MemoryRouter><ul><TicketRow ticket={ticket()} place="B 102" {...props} /></ul></MemoryRouter>)
  return screen.getByRole('link', { name: /Vazamento na garagem/ })
}

describe('TicketRow', () => {
  // The age of a request is told in words, and three hours before a time past midnight is yesterday: the clock stays at
  // midday in the building's time zone, whatever the hour the tests run at.
  beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-12-10T15:00:00Z')) })
  afterEach(() => { vi.useRealTimers() })

  it('shows the request in two lines that open it: subject and age, then unit and category', () => {
    const link = row({ team: true })

    expect(link).toHaveAttribute('href', '/tickets/t1')
    expect(link).toHaveTextContent('há 3 horas')
    expect(screen.getByText('B 102 · Manutenção')).toBeInTheDocument()
    expect(screen.getByText('sem resposta')).toBeInTheDocument()
  })

  it('tells the person who opened it that an answer is awaited, and leaves the unit out when there is none', () => {
    row({ place: '' })

    expect(screen.getByText('Manutenção')).toBeInTheDocument()
    expect(screen.getByText('aguardando resposta')).toBeInTheDocument()
  })

  it('turns red once the deadline passed without an answer', () => {
    row({ ticket: ticket({ responseState: 'Overdue' }) })

    expect(screen.getByText('atrasado')).toBeInTheDocument()
  })

  it('says an urgent request is urgent until it is resolved, beside the tag of the deadline', () => {
    const link = row({ ticket: ticket({ urgent: true }), team: true })

    expect(within(link).getByText('urgente')).toBeInTheDocument()
    expect(within(link).getByText('sem resposta')).toBeInTheDocument()
  })

  it('stops saying urgent once the request is resolved', () => {
    row({ ticket: ticket({ urgent: true, status: 'Resolved', responseState: 'OnTime' }) })

    expect(screen.queryByText('urgente')).not.toBeInTheDocument()
  })

  it('has no tag once answered or resolved, and says the status when the list mixes them', () => {
    row({ ticket: ticket({ status: 'Answered', responseState: 'OnTime' }), showStatus: true })

    expect(screen.getByText('Respondido · B 102 · Manutenção')).toBeInTheDocument()
    expect(screen.queryByText(/sem resposta|atrasado|aguardando/)).not.toBeInTheDocument()
  })
})
