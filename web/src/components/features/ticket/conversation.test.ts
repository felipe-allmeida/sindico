import { describe, expect, it } from 'vitest'
import type { TicketAttachment, TicketMessage } from '../../../api/types'
import { authorLabel, conversationItems, timelineItems } from './conversation'

const message = (id: string, at: string, rest: Partial<TicketMessage> = {}): TicketMessage =>
  ({ id, origin: 'Person', mine: false, authorName: null, authorRole: null, body: id, at, ...rest })

const file = (id: string, at: string, contentType = 'image/png', rest: Partial<TicketAttachment> = {}): TicketAttachment =>
  ({ id, fileName: `${id}.png`, contentType, size: 1, at, ...rest })

describe('the conversation of a request', () => {
  it('puts messages and files in one line of time, a file after the message of the same instant', () => {
    const items = conversationItems(
      [message('m1', '2026-12-07T13:00:00Z'), message('m3', '2026-12-07T13:10:00Z'), message('m2', '2026-12-07T13:05:00Z')],
      [file('a2', '2026-12-07T13:05:00Z'), file('a1', '2026-12-07T13:02:00Z', 'application/pdf'), file('a3', '2026-12-07T13:20:00Z', 'image/webp', { origin: 'Team', mine: true })],
    )

    expect(items.map((item) => `${item.kind}:${item.id}`)).toEqual(['message:m1', 'file:a1', 'message:m2', 'file:a2', 'message:m3', 'file:a3'])
    expect(items.filter((item) => item.kind === 'file').map((item) => item.kind === 'file' && [item.isImage, item.origin, item.mine]))
      .toEqual([[false, 'Person', false], [true, 'Person', false], [true, 'Team', true]])
    expect(conversationItems([], [])).toEqual([])
  })

  it('names who wrote: the assistant, the team with the role held then, and the person, who reads "You" in the own messages', () => {
    expect(authorLabel({ origin: 'Assistant', mine: false }, 'Bruno Reis')).toBe('Assistente')
    expect(authorLabel({ origin: 'Team', mine: false, authorName: 'Paula Teixeira', authorRole: 'Manager' }, 'Bruno Reis')).toBe('Paula Teixeira · Síndico')
    expect(authorLabel({ origin: 'Team', mine: true, authorName: 'Paula Teixeira', authorRole: 'DeputyManager' }, 'Bruno Reis')).toBe('Paula Teixeira · Subsíndico')
    expect(authorLabel({ origin: 'Team', mine: false, authorName: 'Paula Teixeira', authorRole: null }, 'Bruno Reis')).toBe('Paula Teixeira')
    expect(authorLabel({ origin: 'Team', mine: false, authorName: null, authorRole: null }, 'Bruno Reis')).toBe('Equipe do síndico')
    expect(authorLabel({ origin: 'Person', mine: true, authorName: 'Bruno Reis' }, 'Bruno Reis')).toBe('Você')
    expect(authorLabel({ origin: 'Person', mine: false, authorName: 'Bruno R.' }, 'Bruno Reis')).toBe('Bruno R.')
    expect(authorLabel({ origin: 'Person', mine: false }, 'Bruno Reis')).toBe('Bruno Reis')
  })

  it('tells each event with its name, who did it and when, and says what was done with the assistant', () => {
    const now = new Date('2026-12-08T15:00:00Z')
    const items = timelineItems([
      { kind: 'OpenedUrgent', at: '2026-12-07T16:05:00Z', actorName: 'Bruno Reis', throughAssistant: true },
      { kind: 'TeamAlerted', at: '2026-12-07T16:05:00Z', actorName: null, throughAssistant: false },
      { kind: 'FirstResponse', at: '2026-12-08T13:00:00Z', actorName: 'Paula Teixeira', throughAssistant: false },
      { kind: 'UnmarkedUrgent', at: '2026-12-08T13:01:00Z', actorName: 'Paula Teixeira', throughAssistant: false },
      { kind: 'MarkedUrgent', at: '2026-12-08T13:02:00Z', actorName: 'Paula Teixeira', throughAssistant: false },
      { kind: 'Resolved', at: '2026-12-08T13:03:00Z', actorName: 'Paula Teixeira', throughAssistant: false },
      { kind: 'Reopened', at: '2026-12-08T13:04:00Z', actorName: 'Bruno Reis', throughAssistant: false },
      { kind: 'Opened', at: '2026-12-08T13:05:00Z', actorName: null, throughAssistant: false },
    ], now)

    expect(items.map((item) => [item.title, item.detail])).toEqual([
      ['Aberto como urgente', 'Bruno Reis · pela assistente · ontem às 13:05'],
      ['Equipe avisada por e-mail', 'ontem às 13:05'],
      ['Primeira resposta', 'Paula Teixeira · hoje às 10:00'],
      ['Urgência retirada', 'Paula Teixeira · hoje às 10:01'],
      ['Marcado como urgente', 'Paula Teixeira · hoje às 10:02'],
      ['Encerrado', 'Paula Teixeira · hoje às 10:03'],
      ['Reaberto', 'Bruno Reis · hoje às 10:04'],
      ['Aberto', 'hoje às 10:05'],
    ])
    expect(new Set(items.map((item) => item.id)).size).toBe(8)
  })
})
