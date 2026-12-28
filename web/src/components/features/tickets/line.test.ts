import { describe, expect, it } from 'vitest'
import type { Ticket } from '../../../api/types'
import { deadlineOf, lastWords, placeOf, shortWhen, standingLabel, standingOf, wroteBack } from './line'

const now = new Date('2026-12-10T15:00:00Z')

const base: Ticket = {
  id: 't1', number: 41, subject: 'Vazamento', category: 'Maintenance', status: 'Open', openedByUserId: 'u2', openedAt: '2026-12-10T12:00:00Z',
  responseDueAt: '2026-12-10T16:41:00Z', firstResponseAt: null, resolvedAt: null, responseState: 'Running', urgent: false, alertedAt: null,
}

describe('line of a request', () => {
  it('a request stands by what asks most of the team: resolved, urgent, late, waiting or answered', () => {
    expect(standingOf(base)).toBe('waiting')
    expect(standingOf({ ...base, responseState: 'Overdue' })).toBe('late')
    expect(standingOf({ ...base, urgent: true, responseState: 'Overdue' })).toBe('urgent')
    expect(standingOf({ ...base, status: 'Answered', responseState: 'OnTime' })).toBe('answered')
    expect(standingOf({ ...base, status: 'Answered', urgent: true, responseState: 'OnTime' })).toBe('urgent')
    expect(standingOf({ ...base, status: 'Open', responseState: 'Late' })).toBe('waiting')
    expect(standingOf({ ...base, status: 'Resolved', urgent: true, responseState: 'Overdue' })).toBe('resolved')
  })

  it('names each standing, and the one that waits by who reads it', () => {
    expect(['urgent', 'late', 'answered', 'resolved'].map((s) => standingLabel(s as 'urgent', true))).toEqual(['Urgente', 'Atrasado', 'Respondido', 'Resolvido'])
    expect([standingLabel('waiting', true), standingLabel('waiting', false)]).toEqual(['Sem resposta', 'Aguardando resposta'])
  })

  it('writes an instant as the hour when it is today in Brasília, and as the day when it is not', () => {
    expect(shortWhen('2026-12-10T16:41:00Z', now)).toBe('13h41')
    expect(shortWhen('2026-12-10T02:59:00Z', now)).toBe('09/12')
    expect(shortWhen('2026-12-11T12:00:00Z', now)).toBe('11/12')
  })

  it('the end of the line is the deadline while nobody answered, and when the request last moved after that', () => {
    expect(deadlineOf({ ticket: base, lastMessage: null }, now)).toEqual({ text: 'até 13h41', late: false })
    expect(deadlineOf({ ticket: { ...base, responseState: 'Overdue', responseDueAt: '2026-12-09T13:15:00Z' }, lastMessage: null }, now)).toEqual({ text: 'venceu 09/12', late: true })
    const message = { fromTeam: true, mine: false, authorName: null, excerpt: 'Feito.', at: '2026-12-10T14:05:00Z' }
    expect(deadlineOf({ ticket: { ...base, status: 'Answered', responseState: 'OnTime', firstResponseAt: '2026-12-10T13:00:00Z' }, lastMessage: message }, now)).toEqual({ text: '11h05', late: false })
    expect(deadlineOf({ ticket: { ...base, status: 'Answered', responseState: 'Late', firstResponseAt: '2026-12-10T13:00:00Z' }, lastMessage: null }, now)).toEqual({ text: '10h00', late: false })
    expect(deadlineOf({ ticket: { ...base, status: 'Resolved', responseState: 'Overdue', resolvedAt: '2026-12-08T13:00:00Z' }, lastMessage: message }, now)).toEqual({ text: '08/12', late: false })
    expect(deadlineOf({ ticket: { ...base, status: 'Resolved', responseState: 'Running' }, lastMessage: null }, now)).toEqual({ text: '09h00', late: false })
  })

  it('puts who of the team wrote in front of the last message, and nothing in front of what the person wrote', () => {
    const last = { fromTeam: true, mine: false, authorName: 'Paula', excerpt: 'Feito.', at: '' }
    expect(lastWords({ lastMessage: null })).toBe('')
    expect(lastWords({ lastMessage: { ...last, fromTeam: false, authorName: null } })).toBe('Feito.')
    expect(lastWords({ lastMessage: last })).toBe('Paula: Feito.')
    expect(lastWords({ lastMessage: { ...last, authorName: null } })).toBe('Equipe: Feito.')
    expect(lastWords({ lastMessage: { ...last, mine: true } })).toBe('Você: Feito.')
    expect(lastWords({ lastMessage: { ...last, fromTeam: false, mine: true, authorName: null } })).toBe('Você: Feito.')
  })

  it('joins the units of who opened it, and knows when the person wrote again after an answer', () => {
    expect(placeOf({ units: [] })).toBe('')
    expect(placeOf({ units: [{ part: 'RESIDENCIAL', block: 'A', number: '301' }, { part: '', block: '', number: '12' }] })).toBe('Residencial A 301, 12')
    expect(wroteBack({ status: 'Open', firstResponseAt: '2026-12-10T13:00:00Z' })).toBe(true)
    expect(wroteBack({ status: 'Open', firstResponseAt: null })).toBe(false)
    expect(wroteBack({ status: 'Answered', firstResponseAt: '2026-12-10T13:00:00Z' })).toBe(false)
    expect(wroteBack({ status: 'Resolved', firstResponseAt: '2026-12-10T13:00:00Z' })).toBe(false)
  })
})
