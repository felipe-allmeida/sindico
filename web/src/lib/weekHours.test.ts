import { describe, expect, it } from 'vitest'
import { barOf, dayName, hourText, inWeekOrder, isTime, minutesOf, sameEveryDay, scheduleSummary, weekdays, withDay, withHours, type DayHours } from './weekHours'

const day = (name: DayHours['day'], opens = '09:00', closes = '22:00'): DayHours => ({ day: name, opens, closes })

describe('the hours of a week', () => {
  it('says a time as people say it', () => {
    expect([hourText('09:00'), hourText('09:30'), hourText('00:00'), hourText('18:05')]).toEqual(['9h', '9h30', '0h', '18h05'])
    expect([minutesOf('00:00'), minutesOf('09:30'), minutesOf('23:59'), minutesOf('')]).toEqual([0, 570, 1439, 0])
    expect(['09:00', '23:59', '24:00', '9:00', '', '09:60'].map(isTime)).toEqual([true, true, false, false, false, false])
    expect(weekdays.map(dayName)).toEqual(['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'])
  })

  it('puts the days in the order of the week, each once', () => {
    expect(inWeekOrder([day('Sunday'), day('Monday'), day('Monday', '10:00')]).map((d) => [d.day, d.opens])).toEqual([['Monday', '09:00'], ['Sunday', '09:00']])
  })

  it('says together the days of the same hours: every day, a run, or a list', () => {
    expect(scheduleSummary(weekdays.map((name) => day(name)))).toBe('Todos os dias, das 9h às 22h')
    expect(scheduleSummary([...weekdays.slice(0, 5).map((name) => day(name)), day('Saturday', '10:00', '18:00'), day('Sunday', '10:00', '18:00')]))
      .toBe('Seg a sex, das 9h às 22h; sáb e dom, das 10h às 18h')
    expect(scheduleSummary([day('Monday'), day('Wednesday'), day('Friday')])).toBe('Seg, qua e sex, das 9h às 22h')
    expect(scheduleSummary([day('Friday', '19:00', '01:30')])).toBe('Sex, das 19h às 1h30')
    expect(scheduleSummary([day('Monday'), day('Tuesday')])).toBe('Seg e ter, das 9h às 22h')
    expect(scheduleSummary([])).toBe('')
  })

  it('turns a day on with the hours of the first day, or with the usual ones when it is the first', () => {
    expect(withDay([], 'Wednesday', true)).toEqual([day('Wednesday', '08:00', '22:00')])
    expect(withDay([day('Friday', '10:00', '20:00')], 'Monday', true)).toEqual([day('Monday', '10:00', '20:00'), day('Friday', '10:00', '20:00')])
    expect(withDay([day('Monday'), day('Friday')], 'Monday', false)).toEqual([day('Friday')])
    expect(withHours([day('Monday'), day('Friday')], 'Friday', { closes: '01:00' })).toEqual([day('Monday'), day('Friday', '09:00', '01:00')])
  })

  it('gives the hours of the first day to every day', () => {
    const all = sameEveryDay([day('Friday', '19:00', '01:00'), day('Tuesday', '10:00', '20:00')])

    expect(all.map((d) => d.day)).toEqual([...weekdays])
    expect(all.every((d) => d.opens === '10:00' && d.closes === '20:00')).toBe(true)
    expect(sameEveryDay([])[0]).toEqual(day('Monday', '08:00', '22:00'))
  })

  it('places the hours on the bar of the day, in two pieces when they run past midnight', () => {
    expect(barOf('06:00', '18:00')).toEqual([{ left: 25, width: 50 }])
    expect(barOf('18:00', '06:00')).toEqual([{ left: 75, width: 25 }, { left: 0, width: 25 }])
    expect(barOf('12:00', '00:00')).toEqual([{ left: 50, width: 50 }])
    expect(barOf('00:00', '00:00')).toEqual([{ left: 0, width: 100 }])
    expect(barOf('', '18:00')).toEqual([])
  })
})
