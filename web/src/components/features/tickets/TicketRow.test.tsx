import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import type { Ticket } from '../../../api/types'
import { TicketRow } from './TicketRow'

function ticket(overrides: Partial<Ticket> = {}): Ticket {
  return {
    id: 't1', number: 41, subject: 'Vazamento na garagem', category: 'Maintenance', status: 'Answered', openedByUserId: 'u2',
    openedAt: '2026-12-08T13:00:00Z', responseDueAt: '2026-12-08T17:00:00Z', firstResponseAt: '2026-12-08T14:00:00Z', resolvedAt: null,
    responseState: 'OnTime', ...overrides,
  }
}

describe('TicketRow', () => {
  it('shows the request in one line that opens it', () => {
    render(<MemoryRouter><ul><TicketRow ticket={ticket()} opener="Marina Dias · 101" /></ul></MemoryRouter>)

    const row = screen.getByRole('link', { name: /Vazamento na garagem/ })
    expect(row).toHaveAttribute('href', '/tickets/t1')
    expect(row).toHaveTextContent('Protocolo 41')
    expect(row).toHaveTextContent('Manutenção')
    expect(row).toHaveTextContent('Marina Dias · 101')
    expect(row).toHaveTextContent('Respondido no prazo')
  })

  it('leaves out who opened it when the reader is that person', () => {
    render(<MemoryRouter><ul><TicketRow ticket={ticket()} opener="" /></ul></MemoryRouter>)

    expect(screen.getByRole('link', { name: /Vazamento na garagem/ })).not.toHaveTextContent('Marina')
  })
})
