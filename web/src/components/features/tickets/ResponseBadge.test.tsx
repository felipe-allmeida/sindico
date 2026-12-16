import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Ticket } from '../../../api/types'
import { ResponseBadge } from './ResponseBadge'

function ticket(overrides: Partial<Ticket> = {}): Ticket {
  return {
    id: 't1', number: 41, subject: 'Vazamento na garagem', category: 'Maintenance', status: 'Answered', openedByUserId: 'u2',
    openedAt: '2026-12-08T13:00:00Z', responseDueAt: '2026-12-08T17:00:00Z', firstResponseAt: '2026-12-08T14:00:00Z', resolvedAt: null,
    responseState: 'OnTime', urgent: false, alertedAt: null, ...overrides,
  }
}

describe('ResponseBadge', () => {
  it('says in words where the request stands against the deadline', () => {
    render(<ResponseBadge ticket={ticket()} />)

    expect(screen.getByText('Respondido no prazo')).toBeInTheDocument()
  })

  it('says a late request is late', () => {
    render(<ResponseBadge ticket={ticket({ status: 'Open', firstResponseAt: null, responseState: 'Overdue' })} />)

    expect(screen.getByText(/^Atrasado/)).toBeInTheDocument()
  })
})
