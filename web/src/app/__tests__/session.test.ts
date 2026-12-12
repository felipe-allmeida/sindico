import { describe, expect, it } from 'vitest'
import { session } from '../session'

const at = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString()
const admin = { token: 'adm', expiresAt: at(60), condoId: null, role: 'Admin' }
const inside = { token: 'dentro', expiresAt: at(60), condoId: 'c1', role: 'Manager' }

describe('session', () => {
  it('entering a building keeps the administrator session for the way back', () => {
    session.set(admin)
    session.enter(inside)

    expect(session.token()).toBe('dentro')
    expect(session.isAdmin()).toBe(false)
    expect(session.cameFromAdmin()).toBe(true)

    expect(session.backToAdmin()).toBe(true)
    expect(session.token()).toBe('adm')
    expect(session.isAdmin()).toBe(true)
    expect(session.cameFromAdmin()).toBe(false)
  })

  it('a plain sign-in is not marked as coming from the administrator, even after one was', () => {
    session.set(admin)
    session.enter(inside)
    session.set({ ...inside, token: 'outra' })

    expect(session.cameFromAdmin()).toBe(false)
    expect(session.backToAdmin()).toBe(false)
    expect(session.token()).toBeNull()
  })

  it('an expired administrator session does not come back', () => {
    session.set({ ...admin, expiresAt: at(-1) })
    sessionStorage.setItem('sindico.admin', JSON.stringify({ ...admin, expiresAt: at(-1) }))
    sessionStorage.setItem('sindico.session', JSON.stringify(inside))

    expect(session.cameFromAdmin()).toBe(false)
    expect(session.backToAdmin()).toBe(false)
  })

  it('signing out forgets both sessions', () => {
    session.set(admin)
    session.enter(inside)
    session.clear()

    expect(session.token()).toBeNull()
    expect(sessionStorage.length).toBe(0)
  })

  it('a building session entered without being administrator keeps nothing aside', () => {
    session.set(inside)
    session.enter({ ...inside, token: 'outra' })

    expect(session.cameFromAdmin()).toBe(false)
  })
})
