import { describe, expect, it } from 'vitest'
import type { Contract, Obligations, Procurement, Statement, TicketSummary, Visits } from '../api/types'
import { contractTerms } from '../test/server'
import { decidedIn, promises, reportRows, reportStateLabel, reportTone, visitsPromise, visitsTitle } from './report'

const month = '2026-12'
const contract: Contract = contractTerms()
const summary: TicketSummary = { month, targetHours: 4, opened: 12, onTime: 9, late: 0, running: 2, overdue: 1, onTimePercent: 90 }
const visits: Visits = { month, weeks: [], kept: 3, missed: 0, keptPercent: 100, required: 1, period: 'Week', monthVisits: 3, items: [] }
const statement: Statement = { month, incomeCents: 0, expenseCents: 0, resultCents: 0, expenses: 4, withReceipt: 3, receiptPercent: 75, accounts: [], entries: [] }
const obligations: Obligations = { open: 5, overdue: 0, dueSoon: 1, pending: 0, items: [] }
const quote = (id: string) => ({ id, supplier: id, amountCents: 100, notes: '', fileId: null, addedAt: '2026-12-01T12:00:00Z' })

function hiring(id: string, quotes: number, decidedAt: string | null): Procurement {
  return {
    id, title: id, description: '', status: decidedAt ? 'Decided' : 'Collecting', createdAt: '2026-11-20T12:00:00Z', requiredQuotes: 3,
    chosenQuoteId: decidedAt ? 'q0' : null, justification: null, decidedAt, quotes: Array.from({ length: quotes }, (_, i) => quote(`q${i}`)),
  }
}

const rows = (over: Partial<Parameters<typeof reportRows>[0]> = {}) =>
  reportRows({ month, contract, summary, visits, statement, procurements: [], obligations, ...over })
const row = (key: string, over: Partial<Parameters<typeof reportRows>[0]> = {}) => rows(over).find((r) => r.key === key)!

describe('service report', () => {
  it('has one row for each promise, in a fixed order', () => {
    expect(rows().map((r) => r.key)).toEqual(['response', 'visits', 'receipts', 'quotes', 'obligations'])
  })

  it('without the visits read, counts none and judges no week', () => {
    expect(row('visits', { visits: undefined })).toMatchObject({ result: 'Nenhuma semana foi avaliada ainda.', state: 'none' })
    expect(row('visits', { visits: undefined, contract: contractTerms({ visitsPeriod: 'Month', visitsCount: 2 }) }))
      .toMatchObject({ result: '0 de 2 visitas feitas no mês.' })
  })

  it('says what was promised with the numbers of the contract', () => {
    const custom = { contract: contractTerms({ responseHours: 1, requiredQuotes: 2, updatedAt: '2026-12-01T12:00:00Z' }) }
    expect(row('response').promise).toBe('Responder todo chamado em até 4 horas úteis')
    expect(row('response', custom).promise).toBe('Responder todo chamado em até 1 hora útil')
    expect(row('quotes', custom).promise).toBe('Levantar 2 orçamentos em cada contratação')
  })

  it('a promise is broken by a single failure and kept only without any', () => {
    expect(row('response')).toMatchObject({ result: '9 de 10 chamados respondidos no prazo.', state: 'broken' })
    expect(row('response', { summary: { ...summary, overdue: 0 } })).toMatchObject({ result: '9 de 9 chamados respondidos no prazo.', state: 'kept' })
    expect(row('response', { summary: { ...summary, overdue: 0, late: 1 } }).state).toBe('broken')
    expect(row('visits')).toMatchObject({ result: '3 de 3 semanas com visita.', state: 'kept' })
    expect(row('visits', { visits: { ...visits, kept: 2, missed: 1 } })).toMatchObject({ result: '2 de 3 semanas com visita.', state: 'broken' })
    expect(row('receipts')).toMatchObject({ result: '3 de 4 despesas com comprovante.', state: 'broken' })
    expect(row('receipts', { statement: { ...statement, withReceipt: 4 } }).state).toBe('kept')
    expect(row('obligations')).toMatchObject({ result: 'Nada vencido entre 5 obrigações.', state: 'kept' })
    expect(row('obligations', { obligations: { ...obligations, overdue: 2 } })).toMatchObject({ result: '2 obrigações vencidas.', state: 'broken' })
  })

  it('a promise with nothing to measure is neither kept nor broken', () => {
    const empty = rows({
      summary: { ...summary, onTime: 0, late: 0, overdue: 0, onTimePercent: null }, visits: { ...visits, kept: 0, missed: 0, keptPercent: null },
      statement: { ...statement, expenses: 0, withReceipt: 0, receiptPercent: null }, obligations: { open: 0, overdue: 0, dueSoon: 0, pending: 0, items: [] },
    })
    expect(empty.map((r) => r.state)).toEqual(['none', 'none', 'none', 'none', 'none'])
    expect(empty.map((r) => r.result)).toEqual([
      'Nenhum chamado chegou ao prazo neste mês.', 'Nenhuma semana foi avaliada ainda.', 'Nenhuma despesa neste mês.',
      'Nenhuma contratação foi decidida neste mês.', 'Nenhuma obrigação cadastrada ainda.',
    ])
  })

  it('counts only the hirings decided in the month, against the quotes of the contract', () => {
    const procurements = [
      hiring('a', 3, '2026-12-10T15:00:00Z'), hiring('b', 2, '2026-12-11T15:00:00Z'), hiring('c', 1, '2026-11-30T15:00:00Z'), hiring('d', 0, null),
    ]
    expect(decidedIn(procurements, month).map((p) => p.id)).toEqual(['a', 'b'])
    expect(row('quotes', { procurements })).toMatchObject({ result: '1 de 2 contratações decididas com orçamentos suficientes.', state: 'broken' })
    expect(row('quotes', { procurements, contract: { ...contract, requiredQuotes: 2 } }).state).toBe('kept')
  })

  it('a hiring decided late at night belongs to the month of the Brasília calendar', () => {
    const procurements = [hiring('late', 3, '2027-01-01T02:00:00Z'), hiring('next', 3, '2027-01-01T04:00:00Z')]
    expect(decidedIn(procurements, '2026-12').map((p) => p.id)).toEqual(['late'])
    expect(decidedIn(procurements, '2027-01').map((p) => p.id)).toEqual(['next'])
  })

  it('names and colours each standing', () => {
    expect((['kept', 'broken', 'none'] as const).map(reportStateLabel)).toEqual(['Cumprido', 'Não cumprido', 'Sem o que medir'])
    expect((['kept', 'broken', 'none'] as const).map(reportTone)).toEqual(['good', 'bad', 'off'])
  })
})

describe('commitments of the contract', () => {
  const written = [{ id: 'c1', text: 'Reunião mensal com o conselho', kept: true }, { id: 'c2', text: 'Plantão no sábado', kept: false }, { id: 'c3', text: 'Relatório até o dia 10', kept: null }]

  it('lists only the measured commitments in force, then the written ones', () => {
    const list = promises(contractTerms({ visitsEnabled: false, quotesEnabled: false, custom: written }))

    expect(list.map((p) => p.key)).toEqual(['response', 'receipts', 'obligations', 'custom:c1', 'custom:c2', 'custom:c3'])
    expect(list.slice(3).map((p) => p.text)).toEqual(written.map((c) => c.text))
  })

  it('is empty for a contract that promises nothing', () => {
    expect(promises(contractTerms({ responseEnabled: false, visitsEnabled: false, receiptsEnabled: false, quotesEnabled: false, obligationsEnabled: false }))).toEqual([])
  })

  it('says the visit promise by week or by month, with its number', () => {
    expect(visitsPromise({ visitsCount: 1, visitsPeriod: 'Week' })).toBe('Visitar o prédio toda semana')
    expect(visitsPromise({ visitsCount: 3, visitsPeriod: 'Week' })).toBe('Fazer 3 visitas ao prédio toda semana')
    expect(visitsPromise({ visitsCount: 1, visitsPeriod: 'Month' })).toBe('Fazer 1 visita ao prédio todo mês')
    expect(visitsPromise({ visitsCount: 2, visitsPeriod: 'Month' })).toBe('Fazer 2 visitas ao prédio todo mês')
    expect([visitsTitle(1, 'Week'), visitsTitle(2, 'Week'), visitsTitle(1, 'Month'), visitsTitle(4, 'Month')])
      .toEqual(['Visita toda semana', '2 visitas por semana', '1 visita por mês', '4 visitas por mês'])
  })

  it('the report leaves out what the contract does not promise', () => {
    expect(rows({ contract: contractTerms({ responseEnabled: false, obligationsEnabled: false }) }).map((r) => r.key)).toEqual(['visits', 'receipts', 'quotes'])
  })

  it('a written commitment stands as the manager marked it', () => {
    const custom = rows({ contract: contractTerms({ custom: written }) }).slice(5)

    expect(custom.map((r) => [r.promise, r.result, r.state])).toEqual([
      ['Reunião mensal com o conselho', 'O síndico marcou como cumprido.', 'kept'],
      ['Plantão no sábado', 'O síndico marcou como não cumprido.', 'broken'],
      ['Relatório até o dia 10', 'O síndico ainda não marcou.', 'none'],
    ])
  })

  it('visits promised by month are judged by the visits of the month', () => {
    const monthly = contractTerms({ visitsCount: 2, visitsPeriod: 'Month' })
    const of = (kept: number, missed: number, monthVisits: number) =>
      row('visits', { contract: monthly, visits: { ...visits, kept, missed, monthVisits, required: 2, period: 'Month' } })

    expect([of(1, 0, 2), of(0, 1, 1), of(0, 0, 1)].map((r) => [r.result, r.state])).toEqual([
      ['2 de 2 visitas feitas no mês.', 'kept'], ['1 de 2 visitas feitas no mês.', 'broken'], ['1 de 2 visitas feitas no mês.', 'none'],
    ])
  })

  it('weeks with more than one visit promised say so', () => {
    const r = row('visits', { contract: contractTerms({ visitsCount: 2 }), visits: { ...visits, kept: 1, missed: 2, required: 2 } })

    expect([r.promise, r.result, r.state]).toEqual(['Fazer 2 visitas ao prédio toda semana', '1 de 3 semanas com as visitas prometidas.', 'broken'])
  })
})
