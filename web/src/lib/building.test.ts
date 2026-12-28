import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import {
  documentCategories, documentCategoryLabel, fileSize, obligationCategories, obligationCategoryLabel, obligationLabel, obligationTone,
  recurrenceLabel, recurrences,
} from './labels'
import { recordSchema, newDocumentSchema, newNoticeSchema, newObligationSchema } from './schemas'

describe('building labels', () => {
  it('names the categories of obligations and documents', () => {
    expect(obligationCategories.map(obligationCategoryLabel)).toEqual(['Alvarás e licenças', 'Laudos e vistorias', 'Seguro', 'Manutenção', 'Assembleias', 'Outros'])
    expect(documentCategories.map(documentCategoryLabel)).toEqual([
      'Atas', 'Convenção e regimento', 'Alvarás e laudos', 'Seguro', 'Contratos', 'Prestações de contas', 'Outros',
    ])
  })

  it('says how often an obligation repeats', () => {
    expect(recurrences.map(recurrenceLabel)).toEqual([
      'Uma vez só', 'Todo mês', 'A cada 2 meses', 'A cada 3 meses', 'A cada 6 meses', 'Todo ano', 'A cada 2 anos', 'A cada 3 anos', 'A cada 5 anos',
    ])
  })

  it('says where an obligation stands against the due date', () => {
    const today = '2026-12-07'
    expect(obligationLabel({ state: 'Overdue', dueDate: '2026-11-27', cancelReason: null }, today)).toBe('Vencida desde 27/11')
    expect(obligationLabel({ state: 'DueSoon', dueDate: '2026-12-07', cancelReason: null }, today)).toBe('Vence hoje')
    expect(obligationLabel({ state: 'DueSoon', dueDate: '2026-12-08', cancelReason: null }, today)).toBe('Vence amanhã')
    expect(obligationLabel({ state: 'DueSoon', dueDate: '2026-12-27', cancelReason: null }, today)).toBe('Vence em 20 dias')
    expect(obligationLabel({ state: 'Ok', dueDate: '2027-04-06', cancelReason: null }, today)).toBe('Vence em 06/04/2027')
    expect(obligationLabel({ state: 'Closed', dueDate: '2026-01-01', cancelReason: null }, today)).toBe('Feita')
    expect(obligationLabel({ state: 'Closed', dueDate: '2026-01-01', cancelReason: 'Retirado' }, today)).toBe('Cancelada')
    expect(obligationLabel({ state: 'Pending', dueDate: null, cancelReason: null }, today)).toBe('A informar')
  })

  it('only an obligation far from due is good, one still to be dated asks for attention, and a closed one counts nowhere', () => {
    expect((['Ok', 'DueSoon', 'Pending', 'Overdue', 'Closed'] as const).map(obligationTone)).toEqual(['good', 'wait', 'wait', 'bad', 'off'])
  })

  it('says the size of a file', () => {
    expect(fileSize(340_000)).toBe('340 kB')
    expect(fileSize(12)).toBe('1 kB')
    expect(fileSize(999_400)).toBe('999 kB')
    expect(fileSize(1_000_000)).toBe('1 MB')
    expect(fileSize(1_240_000)).toBe('1,2 MB')
    expect(fileSize(10 * 1024 * 1024)).toBe('10,5 MB')
  })

  it('for any size, the text is a number followed by kB or MB', () => {
    const sizeLabel = /^\d{1,3}(?:\.\d{3})*(?:,\d)? (?:kB|MB)$/
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 10 * 1024 * 1024 }), (bytes) => sizeLabel.test(fileSize(bytes))),
      { examples: [[999_500]] },
    )
  })
})

describe('building forms', () => {
  const first = (result: { error?: { issues: { message: string }[] } }) => result.error?.issues[0]?.message
  const obligation = { title: 'Laudo do elevador', category: 'Inspection', dueDate: '2027-01-10', recurrenceMonths: '12', leadDays: '30', notes: '' }

  it('validates an obligation', () => {
    expect(newObligationSchema.safeParse({ ...obligation, title: ' Laudo do elevador ', notes: ' x ' }).data).toEqual({ ...obligation, notes: 'x' })
    expect(first(newObligationSchema.safeParse({ ...obligation, title: ' ' }))).toBe('Informe o título.')
    expect(first(newObligationSchema.safeParse({ ...obligation, title: 'x'.repeat(121) }))).toBe('O título está longo demais.')
    expect(first(newObligationSchema.safeParse({ ...obligation, dueDate: '' }))).toBe('Informe a data.')
    expect(first(newObligationSchema.safeParse({ ...obligation, notes: 'x'.repeat(1001) }))).toBe('As observações estão longas demais.')
    for (const days of ['0', '180', ' 45 ']) expect(newObligationSchema.safeParse({ ...obligation, leadDays: days }).success).toBe(true)
    for (const days of ['181', '', '-1', '1.5', 'dez']) expect(first(newObligationSchema.safeParse({ ...obligation, leadDays: days }))).toBe('A antecedência é um número de dias de 0 a 180.')
    expect(first(newObligationSchema.safeParse({ ...obligation, leadDays: '1000' }))).toBe('A antecedência é um número de dias de 0 a 180.')
  })

  it('validates a completion, a notice and a document', () => {
    const done = { doneOn: '2026-12-07', company: 'Empresa Modelo', note: '' }
    expect(first(recordSchema.safeParse({ ...done, doneOn: '' }))).toBe('Informe a data.')
    expect(first(recordSchema.safeParse({ ...done, doneOn: '2999-01-01' }))).toBe('Escolha um dia até hoje.')
    expect(first(recordSchema.safeParse({ ...done, company: ' ' }))).toBe('Informe quem fez o serviço.')
    expect(first(recordSchema.safeParse({ ...done, company: 'x'.repeat(121) }))).toBe('O nome da empresa leva no máximo 120 caracteres.')
    expect(first(recordSchema.safeParse({ ...done, note: 'x'.repeat(501) }))).toBe('As observações estão longas demais.')
    expect(recordSchema.safeParse({ ...done, company: ' Empresa Modelo ', note: ' ok ' }).data).toEqual({ doneOn: '2026-12-07', company: 'Empresa Modelo', note: 'ok' })
    expect(first(newNoticeSchema.safeParse({ title: ' ', body: 'x' }))).toBe('Informe o título.')
    expect(first(newNoticeSchema.safeParse({ title: 'x', body: ' \n ' }))).toBe('Escreva o aviso.')
    expect(first(newNoticeSchema.safeParse({ title: 'x', body: 'x'.repeat(4001) }))).toBe('O aviso está longo demais.')
    expect(newNoticeSchema.safeParse({ title: ' Água ', body: ' Quinta. ' }).data).toEqual({ title: 'Água', body: 'Quinta.' })
    expect(first(newDocumentSchema.safeParse({ title: '', category: 'Minutes' }))).toBe('Informe o título.')
    expect(newDocumentSchema.safeParse({ title: ' Ata ', category: 'Minutes' }).data).toEqual({ title: 'Ata', category: 'Minutes' })
  })
})
