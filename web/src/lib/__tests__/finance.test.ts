import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { currentMonth, monthName, shiftMonth } from '../dates'
import { entryCategoryLabel, expenseCategories, incomeCategories, isExpense, needsJustification, quotesLabel } from '../labels'
import { formatCents, maxCents, parseMoney, totalsOf } from '../money'
import { newEntrySchema, newProcurementSchema, newQuoteSchema, reasonSchema } from '../schemas'

describe('money', () => {
  it('shows cents as reais', () => {
    expect(formatCents(123456)).toBe('R$ 1.234,56')
    expect(formatCents(5)).toBe('R$ 0,05')
    expect(formatCents(0)).toBe('R$ 0,00')
    expect(formatCents(-4500)).toBe('-R$ 45,00')
  })

  it('reads an amount typed the Brazilian way', () => {
    expect(parseMoney('1.234,56')).toBe(123456)
    expect(parseMoney('1234,5')).toBe(123450)
    expect(parseMoney('45')).toBe(4500)
    expect(parseMoney(' R$ 45,00 ')).toBe(4500)
    expect(parseMoney('r$45')).toBe(4500)
    expect(parseMoney('1.234')).toBe(123400)
    expect(parseMoney('1.234.567')).toBe(123456700)
    expect(parseMoney('45.90')).toBe(4590)
    expect(parseMoney('45.9')).toBe(4590)
    expect(parseMoney('0,05')).toBe(5)
    expect(parseMoney('7,')).toBe(700)
    expect(parseMoney('0')).toBe(0)
  })

  it('refuses what is not an amount', () => {
    for (const text of ['', ' ', 'abc', '12,345', '1,2,3', '12.34,56', '1.23.456', '-5', '1e3', ',50', '12.3456', '12345678901', '1 000x'])
      expect(parseMoney(text), text).toBeNull()
  })

  it('for any amount in cents, reading what is shown gives the amount back', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: maxCents }), (cents) => parseMoney(formatCents(cents)) === cents))
  })

  it('for any text, the result is null or a whole number of cents that is not negative', () => {
    fc.assert(fc.property(fc.string(), (text) => {
      const cents = parseMoney(text)
      return cents === null || (Number.isInteger(cents) && cents >= 0)
    }))
  })
})

describe('months', () => {
  it('says the current month in Brasília', () => {
    expect(currentMonth(new Date('2026-12-07T13:00:00Z'))).toBe('2026-12')
    expect(currentMonth(new Date('2027-01-01T02:00:00Z'))).toBe('2026-12')
    expect(currentMonth(new Date('2027-01-01T03:00:00Z'))).toBe('2027-01')
  })

  it('moves across the turn of the year', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
    expect(shiftMonth('2027-01', -1)).toBe('2026-12')
    expect(shiftMonth('2026-06', 0)).toBe('2026-06')
    expect(shiftMonth('2026-03', -14)).toBe('2025-01')
  })

  it('for any month, going forward and back returns to it', () => {
    fc.assert(fc.property(fc.integer({ min: 2000, max: 2100 }), fc.integer({ min: 1, max: 12 }), fc.integer({ min: -600, max: 600 }), (y, m, by) => {
      const month = `${y}-${String(m).padStart(2, '0')}`
      const moved = shiftMonth(month, by)
      return /^\d{4}-(0[1-9]|1[0-2])$/.test(moved) && shiftMonth(moved, -by) === month
    }))
  })

  it('names a month in words', () => {
    expect(monthName('2026-12')).toBe('dezembro de 2026')
    expect(monthName('2027-01')).toBe('janeiro de 2027')
  })
})

describe('accounts labels', () => {
  it('names every category and knows which are expenses', () => {
    expect(incomeCategories.map(entryCategoryLabel)).toEqual(['Taxas de condomínio', 'Multas e juros', 'Aluguel de áreas comuns', 'Outras entradas'])
    expect(expenseCategories.map(entryCategoryLabel)).toEqual([
      'Funcionários e folha', 'Água, luz e gás', 'Manutenção', 'Limpeza', 'Segurança e portaria', 'Administração', 'Seguro',
      'Impostos e taxas', 'Obras e melhorias', 'Outras despesas',
    ])
    expect(expenseCategories.every(isExpense)).toBe(true)
    expect(incomeCategories.some(isExpense)).toBe(false)
    expect(isExpense('Party')).toBe(false)
  })

  const quote = (id: string, amountCents: number) => ({ id, supplier: id, amountCents, notes: '', fileId: null, addedAt: '' })

  it('counts the quotes against the three required', () => {
    expect(quotesLabel({ quotes: [], requiredQuotes: 3 })).toBe('0 de 3 orçamentos')
    expect(quotesLabel({ quotes: [quote('a', 1)], requiredQuotes: 3 })).toBe('1 de 3 orçamentos')
    expect(quotesLabel({ quotes: [quote('a', 1), quote('b', 2), quote('c', 3), quote('d', 4)], requiredQuotes: 3 })).toBe('4 de 3 orçamentos')
  })

  it('asks for a reason with fewer than three quotes or when the choice is not the cheapest', () => {
    const three = { quotes: [quote('a', 100), quote('b', 100), quote('c', 200)], requiredQuotes: 3 }
    expect(needsJustification(three, 'a')).toBe(false)
    expect(needsJustification(three, 'b')).toBe(false)
    expect(needsJustification(three, 'c')).toBe(true)
    expect(needsJustification(three, 'zz')).toBe(false)
    expect(needsJustification({ quotes: three.quotes.slice(0, 2), requiredQuotes: 3 }, 'a')).toBe(true)
  })
})

describe('accounts forms', () => {
  const first = (result: { error?: { issues: { message: string }[] } }) => result.error?.issues[0]?.message
  const entry = { account: '', date: '2026-12-07', description: 'Luz', category: 'Utilities', amount: '45,00', supplier: '' }

  it('validates an entry', () => {
    expect(newEntrySchema.safeParse({ ...entry, description: ' Luz ', supplier: ' CEEE ' }).data).toEqual({ ...entry, supplier: 'CEEE' })
    expect(first(newEntrySchema.safeParse({ ...entry, date: '' }))).toBe('Informe a data.')
    expect(first(newEntrySchema.safeParse({ ...entry, description: ' ' }))).toBe('Informe a descrição.')
    expect(first(newEntrySchema.safeParse({ ...entry, description: 'x'.repeat(161) }))).toBe('A descrição está longa demais.')
    expect(newEntrySchema.safeParse({ ...entry, description: 'x'.repeat(160) }).success).toBe(true)
    expect(first(newEntrySchema.safeParse({ ...entry, amount: '' }))).toBe('Informe um valor maior que zero, como 1.234,56.')
    expect(first(newEntrySchema.safeParse({ ...entry, amount: '0,00' }))).toBe('Informe um valor maior que zero, como 1.234,56.')
    expect(first(newEntrySchema.safeParse({ ...entry, amount: 'abc' }))).toBe('Informe um valor maior que zero, como 1.234,56.')
    expect(first(newEntrySchema.safeParse({ ...entry, amount: '10.000.000,01' }))).toBe('O valor é alto demais.')
    expect(newEntrySchema.safeParse({ ...entry, amount: '10.000.000,00' }).success).toBe(true)
    expect(first(newEntrySchema.safeParse({ ...entry, supplier: 'x'.repeat(121) }))).toBe('O nome do fornecedor está longo demais.')
  })

  it('validates a reason, a hiring and a quote', () => {
    expect(reasonSchema.safeParse({ reason: ' Em dobro ' }).data).toEqual({ reason: 'Em dobro' })
    expect(first(reasonSchema.safeParse({ reason: ' ' }))).toBe('Informe o motivo.')
    expect(first(reasonSchema.safeParse({ reason: 'x'.repeat(501) }))).toBe('O motivo está longo demais.')
    expect(first(newProcurementSchema.safeParse({ title: ' ', description: '' }))).toBe('Informe o título.')
    expect(first(newProcurementSchema.safeParse({ title: 'x'.repeat(121), description: '' }))).toBe('O título está longo demais.')
    expect(first(newProcurementSchema.safeParse({ title: 'x', description: 'x'.repeat(2001) }))).toBe('A descrição está longa demais.')
    expect(newProcurementSchema.safeParse({ title: ' Pintura ', description: '' }).data).toEqual({ title: 'Pintura', description: '' })
    expect(first(newQuoteSchema.safeParse({ supplier: ' ', amount: '1', notes: '' }))).toBe('Informe o fornecedor.')
    expect(first(newQuoteSchema.safeParse({ supplier: 'x', amount: '', notes: '' }))).toBe('Informe um valor maior que zero, como 1.234,56.')
    expect(first(newQuoteSchema.safeParse({ supplier: 'x', amount: '1', notes: 'x'.repeat(501) }))).toBe('As observações estão longas demais.')
    expect(newQuoteSchema.safeParse({ supplier: ' Tintas Sul ', amount: '1.500,00', notes: ' ' }).data).toEqual({ supplier: 'Tintas Sul', amount: '1.500,00', notes: '' })
  })
})

describe('totals of a list of entries', () => {
  const line = fc.record({ kind: fc.constantFrom('Income' as const, 'Expense' as const), amountCents: fc.integer({ min: 1, max: 1_000_000 }), voided: fc.boolean() })

  it('sums income and expenses apart and leaves the cancelled ones out', () => {
    expect(totalsOf([
      { kind: 'Income', amountCents: 1000, voided: false }, { kind: 'Expense', amountCents: 300, voided: false },
      { kind: 'Expense', amountCents: 999, voided: true },
    ])).toEqual({ incomeCents: 1000, expenseCents: 300, resultCents: 700 })
  })

  it('the totals of two lists add up to the totals of both together', () => {
    fc.assert(fc.property(fc.array(line), fc.array(line), (a, b) => {
      const [ta, tb, all] = [totalsOf(a), totalsOf(b), totalsOf([...a, ...b])]
      return all.incomeCents === ta.incomeCents + tb.incomeCents && all.expenseCents === ta.expenseCents + tb.expenseCents
        && all.resultCents === all.incomeCents - all.expenseCents
    }))
  })
})
