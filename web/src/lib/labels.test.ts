import { describe, expect, it } from 'vitest'
import { grantableRoles, greetingName, initials, kindLabel, roleLabel, roles, unitLabel, accountLabel, partLabel } from './labels'

describe('labels', () => {
  it('names roles and relations in Portuguese and keeps an unknown role as it is', () => {
    expect(roles.map(roleLabel)).toEqual(['Morador', 'Conselheiro', 'Subsíndico', 'Equipe do síndico', 'Síndico'])
    expect(roleLabel('Auditor')).toBe('Auditor')
    expect([kindLabel('Owner'), kindLabel('Tenant'), kindLabel('Dweller')]).toEqual(['Proprietário', 'Inquilino', 'Mora na unidade'])
  })

  it('only the manager gives the team and manager roles', () => {
    expect(grantableRoles('Manager')).toEqual(['Resident', 'Counselor', 'DeputyManager', 'Staff', 'Manager'])
    expect(grantableRoles('Staff')).toEqual(['Resident', 'Counselor'])
    expect(grantableRoles('DeputyManager')).toEqual(grantableRoles('Staff'))
    expect(grantableRoles('Counselor')).toEqual([])
    expect(grantableRoles('Resident')).toEqual([])
  })

  it('calls a unit by block and number', () => {
    expect(unitLabel({ block: 'A', number: '301' })).toBe('A 301')
    expect(unitLabel({ block: '', number: '301' })).toBe('301')
    expect(unitLabel({ part: 'RESIDENCIAL', block: 'A', number: '301' })).toBe('Residencial A 301')
    expect(unitLabel({ part: 'COMERCIAL', block: '', number: 'LOJA 1' })).toBe('Comercial LOJA 1')
    expect(partLabel('ESTACIONAMENTO COBERTO')).toBe('Estacionamento Coberto')
    expect(accountLabel('')).toBe('Geral')
    expect(accountLabel('RESIDENCIAL')).toBe('Residencial')
  })

  it('takes the first letter of the first and last names', () => {
    expect(initials('Ana Maria Pires')).toBe('AP')
    expect(initials(' ana ')).toBe('A')
    expect(initials('')).toBe('?')
  })

  it('greets by the first name and keeps a title with it', () => {
    expect(greetingName('Paula Souza')).toBe('Paula')
    expect(greetingName('Dra. Carla Menezes')).toBe('Dra. Carla')
    expect(greetingName('sr Jorge')).toBe('sr Jorge')
    expect(greetingName('Dra.')).toBe('Dra.')
    expect(greetingName('  ')).toBe('')
  })
})
