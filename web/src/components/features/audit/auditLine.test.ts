import { describe, expect, it } from 'vitest'
import { actorOf, byDay, dayHeading, hourOf, type AuditLine } from './auditLine'

const line = (id: string, at: string): AuditLine => ({ id, at, who: 'Paula', role: 'Síndico', phrase: '', item: '', under: '', opens: '' })

describe('a line of the audit', () => {
  it('names the day by how far it is: today, yesterday, or the weekday', () => {
    expect(dayHeading('2026-12-23', '2026-12-23')).toBe('Hoje, quarta-feira, 23 de dezembro')
    expect(dayHeading('2026-12-22', '2026-12-23')).toBe('Ontem, terça-feira, 22 de dezembro')
    expect(dayHeading('2026-12-21', '2026-12-23')).toBe('Segunda-feira, 21 de dezembro')
    // Another year says which, so two Decembers are not taken for one.
    expect(dayHeading('2025-12-21', '2026-12-23')).toBe('Domingo, 21 de dezembro de 2025')
  })

  it('writes the hour in the time of the building', () => {
    expect(hourOf('2026-12-08T15:30:00Z')).toBe('12h30')
    expect(hourOf('2026-12-08T02:05:00Z')).toBe('23h05')
  })

  it('gathers the lines by the day of the building, in the order they came', () => {
    const days = byDay([line('a', '2026-12-09T03:00:00Z'), line('b', '2026-12-09T02:59:00Z'), line('c', '2026-12-08T12:00:00Z')])
    expect(days.map((day) => [day.day, day.lines.map((l) => l.id)])).toEqual([['2026-12-09', ['a']], ['2026-12-08', ['b', 'c']]])
    expect(byDay([])).toEqual([])
  })

  it('says who acted with the role held then, and from where when it was not the site', () => {
    const record = { actorUserId: 'u1', actorName: 'Bruno Reis', actorRole: 'Resident', source: 'api' } as const
    expect(actorOf(record)).toEqual({ who: 'Bruno Reis', role: 'Morador' })
    expect(actorOf({ ...record, source: 'conversation' })).toEqual({ who: 'Bruno Reis', role: 'Morador, pelo WhatsApp' })
    expect(actorOf({ ...record, actorRole: 'DeputyManager' })).toEqual({ who: 'Bruno Reis', role: 'Subsíndico' })
    expect(actorOf({ ...record, actorRole: null })).toEqual({ who: 'Bruno Reis', role: '' })
    expect(actorOf({ ...record, actorRole: null, source: 'conversation' })).toEqual({ who: 'Bruno Reis', role: 'pelo WhatsApp' })
  })

  it('names the system, the administrator of the service and who can no longer be named', () => {
    expect(actorOf({ actorUserId: null, actorName: null, actorRole: 'System', source: 'system' })).toEqual({ who: 'Sistema', role: 'Automático' })
    expect(actorOf({ actorUserId: null, actorName: null, actorRole: null, source: 'documents' })).toEqual({ who: 'Sistema', role: 'Automático' })
    expect(actorOf({ actorUserId: 'a1', actorName: null, actorRole: 'Admin', source: 'api' })).toEqual({ who: 'Administrador do serviço', role: '' })
    expect(actorOf({ actorUserId: 'a1', actorName: 'Atendimento', actorRole: 'Admin', source: 'api' })).toEqual({ who: 'Atendimento', role: 'Administrador do serviço' })
    expect(actorOf({ actorUserId: 'u9', actorName: null, actorRole: 'Resident', source: 'api' })).toEqual({ who: 'Alguém de fora do prédio', role: 'Morador' })
  })
})
