import { act, render, screen } from '@testing-library/react'
import { MemoryRouter, useLocation, useNavigate } from 'react-router'
import { describe, expect, it } from 'vitest'
import { pageOf, useAddress, type Address } from './address'

let address: Address
let back: () => void

/** Shows where the screen is and hands the test the address of the screen, as a page would use it. */
function Probe() {
  address = useAddress()
  const navigate = useNavigate()
  back = () => void navigate(-1)
  const location = useLocation()
  return <output aria-label="address">{location.pathname + location.search}</output>
}

function open(path: string) {
  render(<MemoryRouter initialEntries={['/start', path]} initialIndex={1}><Probe /></MemoryRouter>)
}

const where = () => screen.getByRole('status', { name: 'address' }).textContent

describe('pageOf', () => {
  it.each([[null, 1], ['', 1], ['0', 1], ['1', 1], ['-3', 1], ['2.5', 1], ['abc', 1], ['2', 2], ['14', 14]])('reads %s as page %i', (text, page) => {
    expect(pageOf(text)).toBe(page)
  })
})

describe('the filters of a screen in the address', () => {
  it('reads a key as text, and a missing key as the empty text', () => {
    open('/people?q=marina')
    expect(address.text('q')).toBe('marina')
    expect(address.text('kind')).toBe('')
  })

  it('takes only an allowed value, so a broken link falls back instead of reaching the API', () => {
    open('/audit?tab=reads&period=forever')
    expect(address.oneOf('tab', ['changes', 'reads'], 'changes')).toBe('reads')
    expect(address.oneOf('period', ['month', 'year'], 'year')).toBe('year')
    expect(address.oneOf('missing', ['month', 'year'], 'month')).toBe('month')
  })

  it('reads the page, and a malformed page as the first', () => {
    open('/people?page=3')
    expect(address.page).toBe(3)
    act(() => address.change({ page: 'x' }))
    expect(address.page).toBe(1)
  })

  it('writes a filter, keeps the other keys and goes back to the first page', () => {
    open('/audit?tab=reads&page=4')
    act(() => address.change({ q: 'Paula' }))
    expect(where()).toBe('/audit?tab=reads&q=Paula')
  })

  it('keeps the page when asked, for a search that looks only at the page on the screen', () => {
    open('/audit?page=4')
    act(() => address.change({ q: 'Paula' }, { keepPage: true }))
    expect(where()).toBe('/audit?page=4&q=Paula')
  })

  it('leaves empty values and the first page out of the address', () => {
    open('/people?q=marina&page=2')
    act(() => address.change({ q: '', kind: null, other: undefined }))
    expect(where()).toBe('/people')
    act(() => address.change({ page: 3 }))
    expect(where()).toBe('/people?page=3')
    act(() => address.change({ page: 1 }))
    expect(where()).toBe('/people')
  })

  it('starts from nothing when asked, so the keys of one tab do not follow into another', () => {
    open('/audit?kind=Notice&q=x&page=2')
    act(() => address.change({ tab: 'reads' }, { clear: true }))
    expect(where()).toBe('/audit?tab=reads')
  })

  it('replaces the history entry, so typing a search does not fill the back button', () => {
    open('/people')
    act(() => address.change({ q: 'm' }))
    act(() => address.change({ q: 'ma' }))
    act(() => back())
    expect(where()).toBe('/start')
  })

  it('adds a history entry when asked, so the back button returns to the tab before', () => {
    open('/audit')
    act(() => address.change({ tab: 'reads' }, { push: true }))
    act(() => back())
    expect(where()).toBe('/audit')
  })
})
