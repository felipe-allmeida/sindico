import { describe, expect, it } from 'vitest'
import { actionOptions, auditPeriodOptions, periodDays, rolesOf, whoOptions } from './auditFilters'

describe('filters of the audit', () => {
  it('turns a period into the first and the last day asked of the server', () => {
    const today = '2026-12-23'
    expect(periodDays('today', '', '', today)).toEqual({ from: '2026-12-23', to: '2026-12-23' })
    expect(periodDays('7d', '', '', today)).toEqual({ from: '2026-12-17', to: '2026-12-23' })
    expect(periodDays('30d', '', '', today)).toEqual({ from: '2026-11-24', to: '2026-12-23' })
    expect(periodDays('year', '', '', today)).toEqual({ from: '2026-01-01', to: '2026-12-23' })
    // The first days of the year reach back into the year before.
    expect(periodDays('7d', '', '', '2027-01-03')).toEqual({ from: '2026-12-28', to: '2027-01-03' })
  })

  it('uses the dates set by hand as they are, one side or both, and a day that does not exist is no limit', () => {
    expect(periodDays('custom', '2026-12-01', '2026-12-10', '2026-12-23')).toEqual({ from: '2026-12-01', to: '2026-12-10' })
    expect(periodDays('custom', '2026-12-01', '', '2026-12-23')).toEqual({ from: '2026-12-01' })
    expect(periodDays('custom', '', '2026-12-10', '2026-12-23')).toEqual({ to: '2026-12-10' })
    expect(periodDays('custom', 'ontem', '2026-13-45', '2026-12-23')).toEqual({})
    // The dates of another period are not carried into a ready one.
    expect(periodDays('today', '2026-01-01', '2026-01-02', '2026-12-23')).toEqual({ from: '2026-12-23', to: '2026-12-23' })
  })

  it('stands each choice of who for the roles the server recorded', () => {
    expect(whoOptions().map((option) => [option.label, rolesOf(option.value)])).toEqual([
      ['Síndico e subsíndico', ['Manager', 'DeputyManager']], ['Equipe', ['Staff']], ['Moradores', ['Resident', 'Counselor']],
      ['Automático', ['System']], ['Administrador do serviço', ['Admin']],
    ])
    expect([rolesOf(''), rolesOf('nobody')]).toEqual([[], []])
  })

  it('offers the periods and the actions in the order a person reads them', () => {
    expect(auditPeriodOptions().map((option) => option.label)).toEqual(['Hoje', 'Últimos 7 dias', 'Últimos 30 dias', 'Este ano', 'Escolher datas'])
    expect(actionOptions()).toEqual([
      { value: 'Added', label: 'Adicionou' }, { value: 'Changed', label: 'Alterou' }, { value: 'Ended', label: 'Removeu ou cancelou' },
    ])
  })
})
