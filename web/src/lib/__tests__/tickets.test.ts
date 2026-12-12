import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { timeOfDay, whenLabel } from '../dates'
import { categories, categoryLabel, responseLabel, responseTone, ticketStatusLabel, ticketStatuses } from '../labels'
import { messageSchema, newTicketSchema } from '../schemas'

// Monday, 7 December 2026, 10:00 in Brasília.
const now = new Date('2026-12-07T13:00:00Z')

describe('instants in words', () => {
  it('shows the Brasília time of day', () => {
    expect(timeOfDay('2026-12-07T18:30:00Z')).toBe('15:30')
    expect(timeOfDay('2026-12-07T03:05:00Z')).toBe('00:05')
  })

  it('names today, tomorrow and yesterday by the Brasília day, and other days by date', () => {
    expect(whenLabel('2026-12-07T18:30:00Z', now)).toBe('hoje às 15:30')
    expect(whenLabel('2026-12-08T02:30:00Z', now)).toBe('hoje às 23:30')
    expect(whenLabel('2026-12-08T12:00:00Z', now)).toBe('amanhã às 09:00')
    expect(whenLabel('2026-12-06T21:00:00Z', now)).toBe('ontem às 18:00')
    expect(whenLabel('2026-12-14T13:00:00Z', now)).toBe('14/12 às 10:00')
    expect(whenLabel('2026-12-01T13:00:00Z', now)).toBe('01/12 às 10:00')
  })

  it('for any instant, always says a time', () => {
    fc.assert(
      fc.property(fc.integer({ min: -400, max: 400 }), fc.nat(1439), (days, minutes) => {
        const instant = new Date(now.getTime() + days * 86_400_000 + minutes * 60_000).toISOString()
        return /às \d\d:\d\d$/.test(whenLabel(instant, now))
      }),
    )
  })
})

describe('request labels', () => {
  it('names categories and statuses in Portuguese', () => {
    expect(categories.map(categoryLabel)).toEqual(['Manutenção', 'Taxas e cobranças', 'Barulho e vizinhança', 'Áreas comuns', 'Documentos', 'Outro assunto'])
    expect(ticketStatuses.map(ticketStatusLabel)).toEqual(['Aguardando a equipe', 'Respondido', 'Resolvido'])
  })

  it('says where the request stands against the deadline', () => {
    const responseDueAt = '2026-12-07T17:00:00Z'
    expect(responseLabel({ responseState: 'Running', responseDueAt }, now)).toBe('Resposta até hoje às 14:00')
    expect(responseLabel({ responseState: 'Overdue', responseDueAt: '2026-12-04T21:00:00Z' }, now)).toBe('Atrasado: era até 04/12 às 18:00')
    expect(responseLabel({ responseState: 'OnTime', responseDueAt }, now)).toBe('Respondido no prazo')
    expect(responseLabel({ responseState: 'Late', responseDueAt }, now)).toBe('Respondido com atraso')
  })

  it('only an answer on time is good, and only a running deadline is neutral', () => {
    expect([responseTone('OnTime'), responseTone('Running'), responseTone('Overdue'), responseTone('Late')]).toEqual(['good', 'wait', 'bad', 'bad'])
  })
})

describe('request forms', () => {
  const first = (result: { error?: { issues: { message: string }[] } }) => result.error?.issues[0]?.message

  it('validates a new request', () => {
    const ok = newTicketSchema.safeParse({ subject: ' Portão ', category: 'Other', body: ' Não fecha. ' })
    expect(ok.data).toEqual({ subject: 'Portão', category: 'Other', body: 'Não fecha.' })
    expect(first(newTicketSchema.safeParse({ subject: ' ', category: 'Other', body: 'x' }))).toBe('Informe o assunto.')
    expect(first(newTicketSchema.safeParse({ subject: 'x'.repeat(121), category: 'Other', body: 'x' }))).toBe('O assunto está longo demais.')
    expect(newTicketSchema.safeParse({ subject: 'x'.repeat(120), category: 'Other', body: 'x' }).success).toBe(true)
    expect(newTicketSchema.safeParse({ subject: 'x', category: 'Party', body: 'x' }).success).toBe(false)
  })

  it('validates a message', () => {
    expect(messageSchema.safeParse({ body: ' oi ' }).data).toEqual({ body: 'oi' })
    expect(first(messageSchema.safeParse({ body: ' \n ' }))).toBe('Escreva a mensagem.')
    expect(messageSchema.safeParse({ body: 'x'.repeat(4000) }).success).toBe(true)
    expect(first(messageSchema.safeParse({ body: 'x'.repeat(4001) }))).toBe('A mensagem está longa demais.')
  })
})
