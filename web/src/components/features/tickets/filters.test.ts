import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { categories } from '../../../lib/labels'
import { activeCount, apiQuery, cleared, openedChoices, orders, readFilters, writeFilters, type TicketFilters } from './filters'

const none: TicketFilters = { status: '', q: '', urgent: false, overdue: false, categories: [], opened: '', sort: 'Priority' }

const anyFilters = fc.record({
  status: fc.constantFrom('', 'all', 'Open', 'Answered', 'Resolved'),
  q: fc.string(),
  urgent: fc.boolean(),
  overdue: fc.boolean(),
  categories: fc.subarray(categories),
  opened: fc.constantFrom('', ...openedChoices),
  sort: fc.constantFrom(...orders),
}) as fc.Arbitrary<TicketFilters>

describe('filters of the list of requests', () => {
  it('an address with nothing gives no filter and the order by urgency and deadline', () => {
    expect(readFilters(new URLSearchParams(''))).toEqual(none)
    expect(writeFilters(none).toString()).toBe('')
    expect(apiQuery(none, '')).toBe('')
  })

  it('reads each filter from the address and ignores what does not exist', () => {
    expect(readFilters(new URLSearchParams('status=Open&q=gás&urgent=1&overdue=1&category=Billing&category=Maintenance&opened=ThisYear&sort=Newest'))).toEqual({
      status: 'Open', q: 'gás', urgent: true, overdue: true, categories: ['Maintenance', 'Billing'], opened: 'ThisYear', sort: 'Newest',
    })
    expect(readFilters(new URLSearchParams('status=Sleeping&urgent=true&overdue=0&category=Party&opened=Forever&sort=Random'))).toEqual(none)
    expect(readFilters(new URLSearchParams('status=all')).status).toBe('all')
  })

  it('writes to the address only what is picked', () => {
    expect(writeFilters({ ...none, status: 'all', urgent: true, categories: ['Billing', 'Other'], sort: 'Oldest' }).toString())
      .toBe('status=all&urgent=1&category=Billing&category=Other&sort=Oldest')
    expect(writeFilters({ ...none, q: 'a b', overdue: true, opened: 'Last30Days' }).toString()).toBe('q=a+b&overdue=1&opened=Last30Days')
  })

  it('asks the API with the status the list shows, which is not always the one in the address', () => {
    expect(apiQuery({ ...none, status: 'all', q: '  portão ', urgent: true, overdue: true, categories: ['Billing'], opened: 'Last3Months', sort: 'Newest' }, 'Open'))
      .toBe('status=Open&q=port%C3%A3o&urgent=true&overdue=true&category=Billing&opened=Last3Months&sort=Newest')
    expect(apiQuery({ ...none, status: 'Open', q: '   ' }, '')).toBe('')
  })

  it('counts the filters of the menu and clears them, leaving the status, the search and the order', () => {
    const all: TicketFilters = { status: 'Answered', q: 'x', urgent: true, overdue: true, categories: ['Billing', 'Other'], opened: 'ThisYear', sort: 'Oldest' }
    expect(activeCount(all)).toBe(5)
    expect(activeCount(none)).toBe(0)
    expect(activeCount({ ...none, status: 'Open', q: 'x', sort: 'Newest' })).toBe(0)
    expect(cleared(all)).toEqual({ ...none, status: 'Answered', q: 'x', sort: 'Oldest' })
  })

  it('for any filters, reading what was written to the address gives the same filters', () => {
    fc.assert(fc.property(anyFilters, (filters) => {
      expect(readFilters(writeFilters(filters))).toEqual(filters)
    }))
  })

  it('for any filters, clearing leaves none on and changes neither the status, the search nor the order', () => {
    fc.assert(fc.property(anyFilters, (filters) => {
      const after = cleared(filters)
      expect(activeCount(after)).toBe(0)
      expect([after.status, after.q, after.sort]).toEqual([filters.status, filters.q, filters.sort])
    }))
  })
})
