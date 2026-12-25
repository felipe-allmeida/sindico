import { describe, expect, it } from 'vitest'
import type { RecordedChange } from '../../../api/types'
import { changedKindLabel, changedKinds, describeChange, valueLabel } from './changeLog'

const change = (overrides: Partial<RecordedChange> = {}): RecordedChange => ({
  id: 'c1', actionId: 'a1', actorUserId: 'u1', actorName: 'Paula', actorRole: 'Manager', source: 'api', entity: 'Obligation', entityId: 'o1',
  action: 'Modified', count: 1, removed: false, subject: 'Extintores', personName: null,
  fields: [], at: '2026-12-08T15:30:00Z', ...overrides,
})

describe('changes in words', () => {
  it('says each value as people read it', () => {
    expect(valueLabel('LedgerEntry', 'AmountCents', 123456)).toBe('R$ 1.234,56')
    expect(valueLabel('Obligation', 'DueDate', '2026-12-08')).toBe('08/12/2026')
    expect(valueLabel('Ticket', 'ResolvedAt', '2026-12-08T15:30:00Z')).toBe('08/12/2026 às 12:30')
    expect(valueLabel('Obligation', 'RecurrenceMonths', 12)).toBe('Todo ano')
    expect(valueLabel('CommonArea', 'Capacity', 40)).toBe('40')
    expect(valueLabel('BuildingProfile', 'HasPool', true)).toBe('sim')
    expect(valueLabel('BuildingProfile', 'HasPool', false)).toBe('não')
    expect(valueLabel('LedgerEntry', 'Account', '')).toBe('Geral')
    expect(valueLabel('LedgerEntry', 'ReceiptFileId', '0198a1b2-0000-7000-8000-000000000001')).toBe('preenchido')
    expect([valueLabel('Notice', 'Body', null), valueLabel('Notice', 'Body', '')]).toEqual(['vazio', 'vazio'])
  })

  it('names a choice by what it belongs to and keeps an unknown one as it came', () => {
    expect(valueLabel('Ticket', 'Category', 'Billing')).toBe('Taxas e cobranças')
    expect(valueLabel('Document', 'Category', 'Minutes')).toBe('Atas')
    expect(valueLabel('Reservation', 'Status', 'Refused')).toBe('Recusada')
    expect(valueLabel('CommonArea', 'Booking', 'Elsewhere')).toBe('Em outro lugar')
    expect(valueLabel('Occupancy', 'Kind', 'Owner')).toBe('Proprietário')
    expect(valueLabel('Reservation', 'Status', 'Later')).toBe('Later')
  })

  it('cuts a long text', () => {
    expect(valueLabel('Notice', 'Body', 'a'.repeat(80))).toBe('a'.repeat(80))
    expect(valueLabel('Notice', 'Body', 'a'.repeat(81))).toBe(`${'a'.repeat(80)}…`)
  })

  it('says an ending by its verb, and a reopening as a value that changed', () => {
    const closed = describeChange(change({ fields: [{ field: 'ClosedAt', before: null, after: '2026-12-08T15:30:00Z' }, { field: 'CancelReason', before: null, after: 'Sem extintor' }] }))
    expect([closed.action, closed.what, closed.details]).toEqual(['Encerrou', 'Prazo · Extintores', ['Motivo: de vazio para Sem extintor']])
    const reopened = describeChange(change({ fields: [{ field: 'ClosedAt', before: '2026-12-08T15:30:00Z', after: null }] }))
    expect([reopened.action, reopened.details]).toEqual(['Alterou', ['Encerrado em: de 08/12/2026 às 12:30 para vazio']])
  })

  it('names the thing and the person, the system, and who can no longer be named', () => {
    expect(describeChange(change({ entity: 'Occupancy', subject: 'A 101', personName: 'Marina' })).what).toBe('Pessoa da unidade · A 101 · Marina')
    expect(describeChange(change({ entity: 'ServiceContract', subject: null })).what).toBe('Contrato')
    expect(describeChange(change({ actorUserId: null, actorName: null })).who).toBe('Sistema')
    expect(describeChange(change({ actorName: null })).who).toBe('Alguém de fora do prédio')
  })

  it('labels the employee audit filter and changes to a job function', () => {
    const employee = describeChange(change({
      entity: 'Employee', subject: 'Ana', fields: [{ field: 'JobFunction', before: 'Caretaker', after: 'Doorman' }],
    }))
    expect(changedKinds()).toContainEqual({ value: 'Employee', label: 'Funcionário' })
    expect(employee.what).toBe('Funcionário · Ana')
    expect(employee.details).toEqual(['Função: de Zelador para Porteiro'])
    expect(valueLabel('Employee', 'JobFunction', 'Unknown')).toBe('Unknown')
  })

  it('lists the kinds by name and makes an unknown one readable', () => {
    const labels = changedKinds().map((k) => k.label)
    expect(labels).toEqual([...labels].sort((a, b) => a.localeCompare(b)))
    expect(new Set(labels).size).toBe(labels.length)
    expect(changedKindLabel('new_thing')).toBe('new thing')
  })
})
