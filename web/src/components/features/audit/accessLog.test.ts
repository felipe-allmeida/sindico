import { describe, expect, it } from 'vitest'
import type { AccessLogEntry } from '../../../api/types'
import { describeAccess } from './accessLog'

const names = new Map([['u1', 'Paula Souza'], ['u2', 'Marina Dias']])

const read = (overrides: Partial<AccessLogEntry>): AccessLogEntry => ({
  id: 'a1', actorUserId: 'u1', actorName: 'Paula Souza', actorRole: 'Manager', resourceName: 'Marina Dias', source: 'api', resource: 'member', resourceId: 'u2', fields: 'email,name,phone', at: '2026-12-08T15:30:00Z', ...overrides,
})

const words = (overrides: Partial<AccessLogEntry>) => {
  const row = describeAccess(read(overrides), names, 'Edifício Jacarandá')
  return [row.who, row.what, row.fields]
}

describe('reads of personal data in words', () => {
  it('names the record of a person and the conversation by whose they are', () => {
    expect(words({})).toEqual(['Paula Souza', 'Pessoa · Marina Dias', 'e-mail, nome, celular'])
    expect(words({ resource: 'conversation', fields: 'messages' })).toEqual(['Paula Souza', 'Conversa com a assistente · Marina Dias', 'mensagens'])
  })

  it('names a list by what it lists, with the data each line carries', () => {
    expect(words({ resource: 'member_list', resourceId: 'c1' })).toEqual(['Paula Souza', 'Lista de pessoas', 'e-mail, nome, celular'])
    expect(words({ resource: 'employee_list', resourceId: 'c1', fields: 'email,name,phone,unit' }))
      .toEqual(['Paula Souza', 'Contatos dos funcionários', 'e-mail, nome, celular, unidade'])
    expect(words({ resource: 'conversation_summary', resourceId: 'c1', fields: 'questions' }))
      .toEqual(['Paula Souza', 'Perguntas que a assistente não soube responder', 'perguntas'])
  })

  it('keeps a name the site does not know as the server wrote it', () => {
    expect(words({ resource: 'gate_log', resourceId: 'c1', fields: 'plate_number' })).toEqual(['Paula Souza', 'gate log', 'plate number'])
  })
})
