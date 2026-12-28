import { describe, expect, it } from 'vitest'
import type { RecordedChange } from '../../../api/types'
import { features } from '../../../app/features'
import { changedScreens, describeChange, kindsOf, valueLabel } from './changeLog'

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

  it('says what was done in the words of every day, with the screen where it happened', () => {
    const said = (overrides: Partial<RecordedChange>) => { const line = describeChange(change(overrides)); return [line.phrase, line.item, line.under] }
    expect(said({ entity: 'LedgerEntry', subject: 'Material elétrico' })).toEqual(['Corrigiu o lançamento', 'Material elétrico', 'Contas'])
    expect(said({ entity: 'Ticket', action: 'Added', subject: 'Lâmpada queimada' })).toEqual(['Abriu o chamado', 'Lâmpada queimada', 'Chamados'])
    expect(said({ entity: 'Membership', action: 'Deleted', subject: null, personName: 'Sérgio Pinto' })).toEqual(['Removeu do prédio', 'Sérgio Pinto', 'Pessoas'])
    expect(said({ entity: 'Occupancy', action: 'Added', subject: 'A 101', personName: 'Marina' })).toEqual(['Ligou à unidade', 'A 101 · Marina', 'Unidades'])
    expect(said({ entity: 'ServiceContract', subject: null })).toEqual(['Mudou o contrato', '', 'Compromissos'])
  })

  it('says an edit by what it means when the values tell it', () => {
    const said = (entity: RecordedChange['entity'], field: string, before: string | null, after: string | null) =>
      describeChange(change({ entity, fields: [{ field, before, after }] })).phrase
    expect(said('Ticket', 'Status', 'Answered', 'Resolved')).toBe('Encerrou o chamado')
    expect(said('Ticket', 'FirstResponseAt', null, '2026-12-08T15:30:00Z')).toBe('Respondeu o chamado')
    expect(said('Ticket', 'Category', 'Other', 'Billing')).toBe('Mudou o chamado')
    expect(said('Reservation', 'Status', 'Pending', 'Confirmed')).toBe('Aprovou a reserva')
    expect(said('Reservation', 'Status', 'Confirmed', 'Cancelled')).toBe('Cancelou a reserva')
    expect(said('Reservation', 'Status', 'Pending', 'Refused')).toBe('Recusou a reserva')
    expect(said('LedgerEntry', 'VoidedAt', null, '2026-12-08T15:30:00Z')).toBe('Cancelou o lançamento')
    expect(said('Notice', 'WithdrawnAt', null, '2026-12-08T15:30:00Z')).toBe('Retirou o aviso')
    expect(said('Poll', 'ClosedAt', null, '2026-12-08T15:30:00Z')).toBe('Encerrou a enquete')
    expect(said('Membership', 'Role', 'Resident', 'Counselor')).toBe('Mudou o papel de')
  })

  it('says an ending by its verb without repeating its date, and a reopening as a value that changed', () => {
    const closed = describeChange(change({ fields: [{ field: 'ClosedAt', before: null, after: '2026-12-08T15:30:00Z' }, { field: 'CancelReason', before: null, after: 'Sem extintor' }] }))
    expect([closed.phrase, closed.item, closed.values]).toEqual(['Encerrou o prazo', 'Extintores', [{ label: 'Motivo', before: null, after: 'Sem extintor' }]])
    const reopened = describeChange(change({ fields: [{ field: 'ClosedAt', before: '2026-12-08T15:30:00Z', after: null }] }))
    expect([reopened.phrase, reopened.values]).toEqual(['Mudou o prazo', [{ label: 'Encerrado em', before: '08/12/2026 às 12:30', after: null }]])
  })

  it('shows each value before and now, and nothing on the side that was empty', () => {
    const line = describeChange(change({ entity: 'LedgerEntry', subject: 'Material elétrico', fields: [
      { field: 'AmountCents', before: 30000, after: 31000 }, { field: 'Supplier', before: null, after: 'Casa do Eletricista' },
      { field: 'Notes', before: 'Urgente', after: '' }, { field: 'Bill', before: null, after: '' }, { field: 'Account', before: '', after: 'A' },
    ] }))
    expect(line.values).toEqual([
      { label: 'Valor', before: 'R$ 300,00', after: 'R$ 310,00' },
      { label: 'Fornecedor', before: null, after: 'Casa do Eletricista' },
      { label: 'Observações', before: 'Urgente', after: null },
      { label: 'Conta', before: 'Geral', after: 'A' },
    ])
  })

  it('says what one action did to many things in one line, with how many they are', () => {
    const imported = describeChange(change({ entity: 'LedgerEntry', action: 'Added', count: 28, entityId: null, subject: null }))
    expect([imported.phrase, imported.item, imported.under, imported.to, imported.values]).toEqual(['Adicionou', '28 lançamentos', 'Contas', '/accounts', []])
    expect(describeChange(change({ entity: 'Unit', action: 'Deleted', count: 4, entityId: null, subject: null })).item).toBe('4 unidades')
    expect(describeChange(change({ entity: 'Ticket', action: 'Modified', count: 2, entityId: null, subject: null })).phrase).toBe('Alterou')
  })

  it('opens the item when it has a screen of its own, the screen of its kind otherwise, and nothing once removed', () => {
    const to = (overrides: Partial<RecordedChange>) => describeChange(change(overrides)).to
    expect(to({ entity: 'Ticket', entityId: 't1' })).toBe('/tickets/t1')
    expect(to({ entity: 'CommonArea', entityId: 'a1' })).toBe('/areas/a1')
    expect(to({ entity: 'Notice', entityId: 'n1' })).toBe('/notices')
    expect(to({ entity: 'Membership', entityId: 'm1' })).toBe('/people')
    // What was removed, then or later, has no link; a cancelled entry is still on its screen.
    expect(to({ entity: 'Ticket', entityId: 't1', removed: true })).toBeUndefined()
    expect(to({ entity: 'Membership', action: 'Deleted' })).toBeUndefined()
    expect(to({ entity: 'LedgerEntry', fields: [{ field: 'VoidedAt', before: null, after: '2026-12-08T15:30:00Z' }] })).toBe('/accounts')
    // A part of the site that is off has no screen to open, though its changes are still listed.
    expect(to({ entity: 'Procurement', entityId: 'p1' })).toBe('/procurements/p1')
    features.procurements = false
    const hiring = describeChange(change({ entity: 'Procurement', entityId: 'p1', subject: 'Pintura' }))
    expect([hiring.phrase, hiring.under, hiring.to]).toEqual(['Mudou a contratação', 'Contratações', undefined])
  })

  it('offers the screens of the menu that are on, each with the kinds of thing it changes', () => {
    features.procurements = false
    features.visits = false
    features.survey = false
    expect(changedScreens().map((screen) => screen.label)).toEqual([
      'Chamados', 'Avisos', 'Enquetes', 'Compromissos', 'Contas', 'Documentos', 'Funcionários', 'Informações', 'Áreas comuns', 'Reservas', 'Unidades', 'Pessoas',
    ])
    features.visits = true
    expect(changedScreens().map((screen) => screen.value)).toContain('visits')
    expect(kindsOf('accounts')).toEqual(['LedgerEntry', 'StatementImport', 'FindingReview', 'StoredFile'])
    expect(kindsOf('people')).toEqual(['Membership', 'User'])
    expect([kindsOf(''), kindsOf('spaceship')]).toEqual([[], []])
  })

  it('names the fields of an employee and keeps a kind of thing it does not know readable', () => {
    const employee = describeChange(change({ entity: 'Employee', subject: 'Ana', fields: [{ field: 'JobFunction', before: 'Caretaker', after: 'Doorman' }] }))
    expect([employee.phrase, employee.item, employee.values]).toEqual(['Mudou os dados de', 'Ana', [{ label: 'Função', before: 'Zelador', after: 'Porteiro' }]])
    expect(valueLabel('Employee', 'JobFunction', 'Unknown')).toBe('Unknown')
    const unknown = describeChange(change({ entity: 'gate_log' as RecordedChange['entity'], action: 'Added', subject: 'Placa ABC' }))
    expect([unknown.phrase, unknown.item, unknown.under, unknown.to]).toEqual(['Adicionou gate log', 'Placa ABC', '', undefined])
  })
})
