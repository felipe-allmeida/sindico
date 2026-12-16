import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import type { Notice, Ticket, Visit } from '../api/types'
import { recentEvents } from './timeline'

const ticket = (over: Partial<Ticket>): Ticket => ({
  id: 't1', number: 1, subject: 'Portão', category: 'Maintenance', status: 'Open', openedByUserId: 'u1', openedAt: '2026-12-01T10:00:00Z',
  responseDueAt: '2026-12-01T14:00:00Z', firstResponseAt: null, resolvedAt: null, responseState: 'Running', urgent: false, alertedAt: null, ...over,
})
const visit = (over: Partial<Visit>): Visit => ({ id: 'v1', date: '2026-12-02', notes: 'Ronda.', recordedAt: '2026-12-02T12:00:00Z', voidReason: null, photos: [], ...over })
const notice = (over: Partial<Notice>): Notice => ({ id: 'n1', title: 'Falta de água', body: '', publishedAt: '2026-12-03T09:00:00Z', ...over })

describe('recent events', () => {
  it('lists notices, visits and each step of a request, newest first', () => {
    const events = recentEvents({
      notices: [notice({})],
      visits: [visit({}), visit({ id: 'v2', voidReason: 'Prédio errado.' })],
      tickets: [ticket({ firstResponseAt: '2026-12-01T11:00:00Z', resolvedAt: '2026-12-04T08:00:00Z' })],
    }, 10)
    expect(events.map((e) => e.kind)).toEqual(['resolved', 'notice', 'visit', 'answered', 'opened'])
    expect(events[0]).toMatchObject({ subject: 'Portão', to: '/tickets/t1' })
  })

  it('is empty without data', () => {
    expect(recentEvents({}, 5)).toEqual([])
  })

  it('never returns more than the limit and is always sorted from newest to oldest', () => {
    const instant = fc.integer({ min: 0, max: 10_000_000 }).map((n) => new Date(1_780_000_000_000 + n * 1000).toISOString())
    const tickets = fc.array(fc.record({ id: fc.uuid(), openedAt: instant, firstResponseAt: fc.option(instant), resolvedAt: fc.option(instant) }).map((t) => ticket(t)), { maxLength: 8 })
    const visits = fc.array(fc.record({ id: fc.uuid(), recordedAt: instant, voidReason: fc.option(fc.constant('x')) }).map((v) => visit(v)), { maxLength: 8 })
    const notices = fc.array(fc.record({ id: fc.uuid(), publishedAt: instant }).map((n) => notice(n)), { maxLength: 8 })
    fc.assert(fc.property(tickets, visits, notices, fc.integer({ min: 0, max: 12 }), (t, v, n, limit) => {
      const events = recentEvents({ tickets: t, visits: v, notices: n }, limit)
      const voided = new Set(v.filter((x) => x.voidReason !== null).map((x) => `v-${x.id}`))
      return events.length <= limit
        && events.every((e, i) => i === 0 || Date.parse(events[i - 1]!.at) >= Date.parse(e.at))
        && events.every((e) => !voided.has(e.key))
    }))
  })
})
