import { describe, expect, it } from 'vitest'
import type { AccessLogEntry } from '../../../api/types'
import { describeAccess, isOpenedKind, openedKinds } from './accessLog'

const read = (overrides: Partial<AccessLogEntry> = {}): AccessLogEntry => ({
  id: 'a1', actorUserId: 'u1', actorName: 'Paula Souza', actorRole: 'Manager', resourceName: 'Marina Dias', source: 'api', resource: 'member', resourceId: 'u2',
  fields: 'email,name,phone', times: 1, at: '2026-12-08T15:30:00Z', ...overrides,
})

const words = (overrides: Partial<AccessLogEntry> = {}) => {
  const line = describeAccess(read(overrides))
  return [line.phrase, line.item, line.data, line.to]
}

describe('reads of personal data in words', () => {
  it('says whose record or conversation was opened, and where the arrow goes', () => {
    expect(words()).toEqual(['Abriu o cadastro de', 'Marina Dias', 'E-mail, nome e celular', '/people'])
    expect(words({ resource: 'conversation', fields: 'messages' })).toEqual(['Leu a conversa de', 'Marina Dias', 'A conversa inteira', '/conversations/u2'])
  })

  it('names a list by what it lists, with the data each line carries', () => {
    expect(words({ resource: 'member_list', resourceId: 'c1', resourceName: null })).toEqual(['Viu a', 'lista de pessoas', 'E-mail, nome e celular', '/people'])
    expect(words({ resource: 'employee_list', resourceId: 'c1', resourceName: null, fields: 'email,name,phone,unit' }))
      .toEqual(['Viu os', 'contatos dos funcionários', 'E-mail, nome, celular e unidade', '/employees'])
    expect(words({ resource: 'conversation_summary', resourceId: 'c1', resourceName: null, fields: 'questions' }))
      .toEqual(['Viu as', 'perguntas que a assistente não soube responder', 'Perguntas', '/conversations'])
  })

  it('says how many times in the day only when it was more than once', () => {
    expect(describeAccess(read()).under).toBe('')
    expect(describeAccess(read({ times: 3 })).under).toBe('3 vezes no dia')
  })

  it('names the administrator of the service, whose entry opens nothing', () => {
    const entry = describeAccess(read({ actorUserId: 'admin', actorName: null, actorRole: 'Admin', resource: 'condo', resourceId: 'c1', resourceName: null, fields: 'admin_entry' }))
    expect([entry.who, entry.role, entry.phrase, entry.item, entry.data, entry.to]).toEqual(['Administrador do serviço', '', 'Entrou no prédio', '', 'Entrou para dar suporte', undefined])
    const named = describeAccess(read({ actorName: 'Atendimento Pampa Devs', actorRole: 'Admin', resource: 'member_list', resourceName: null }))
    expect([named.who, named.role]).toEqual(['Atendimento Pampa Devs', 'Administrador do serviço'])
  })

  it('still says a person who left was opened, and keeps a name the site does not know as the server wrote it', () => {
    expect(words({ resourceName: null })).toEqual(['Abriu o cadastro de', 'uma pessoa que saiu do prédio', 'E-mail, nome e celular', '/people'])
    expect(words({ resource: 'gate_log', resourceId: 'c1', fields: 'plate_number' })).toEqual(['Abriu', 'gate log', 'Plate number', undefined])
  })

  it('says that someone saw the list of conversations', () => {
    expect(words({ resource: 'conversation_list', resourceId: 'c1', fields: 'name' }).slice(0, 2)).toEqual(['Viu a', 'lista de conversas com a assistente'])
  })

  it('filters only by the kinds of thing it knows', () => {
    expect(openedKinds().map((kind) => kind.label)).toEqual([
      'Cadastro de pessoa', 'Lista de pessoas', 'Contatos dos funcionários', 'Conversa com a assistente', 'Lista de conversas com a assistente', 'Perguntas que a assistente não soube responder', 'Entrada no prédio',
    ])
    expect([isOpenedKind('member'), isOpenedKind('spaceship'), isOpenedKind('')]).toEqual([true, false, false])
  })
})
