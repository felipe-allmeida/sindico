import { describe, expect, it } from 'vitest'
import type { RosterLine, RosterProblem } from '../../api/types'
import { blocks, corrected, isNew, lineStatus, lineTone, problemLabel, summarize, toEntry } from '../roster'

const line = (overrides: Partial<RosterLine> = {}): RosterLine => ({
  part: '', block: '', number: '101', name: 'Marina Dias', kind: 'Owner', email: 'marina@predio.exemplo.test', phone: '', note: '', unverified: false,
  unitExists: false, person: 'New', linkExists: false, problems: [], blocked: false, ...overrides,
})

describe('roster problems', () => {
  it('says every problem in a sentence of its own', () => {
    const problems: RosterProblem[] = ['NumberRequired', 'LabelTooLong', 'NameRequired', 'InvalidEmail', 'NoEmail', 'InvalidPhone', 'PhoneTaken', 'UnknownKind', 'Repeated', 'Unsure', 'Unverified']
    const texts = problems.map((problem) => problemLabel(problem, { note: 'dois nomes na linha' }))

    expect(new Set(texts).size).toBe(problems.length)
    for (const [index, text] of texts.entries()) expect(text).not.toBe(problems[index])
    expect(problemLabel('NumberRequired', { note: '' })).toBe('Falta o número da unidade.')
    expect(problemLabel('Unsure', { note: 'dois nomes na linha' })).toBe('A leitura automática ficou em dúvida: dois nomes na linha')
  })

  it('shows the name of a problem the site does not know yet', () => {
    expect(problemLabel('Later' as RosterProblem, { note: '' })).toBe('Later')
  })

  it('only what makes a line unusable keeps the list from being saved', () => {
    expect((['NumberRequired', 'LabelTooLong', 'NameRequired', 'InvalidEmail'] as const).every(blocks)).toBe(true)
    expect((['NoEmail', 'InvalidPhone', 'PhoneTaken', 'UnknownKind', 'Repeated', 'Unsure', 'Unverified'] as const).some(blocks)).toBe(false)
  })
})

describe('roster lines', () => {
  it('a line is new when the unit, the person or the link is not in the building yet', () => {
    expect(isNew(line())).toBe(true)
    expect(isNew(line({ unitExists: true, person: 'Known', linkExists: false }))).toBe(true)
    expect(isNew(line({ unitExists: true, person: 'New', linkExists: true }))).toBe(true)
    expect(isNew(line({ unitExists: false, person: 'None' }))).toBe(true)
    expect(isNew(line({ unitExists: true, person: 'Known', linkExists: true }))).toBe(false)
    expect(isNew(line({ unitExists: true, person: 'None' }))).toBe(false)
    expect(isNew(line({ unitExists: true, person: 'LeftOut' }))).toBe(false)
  })

  it('shows first what blocks, then what has a doubt, then whether it is new', () => {
    expect(lineTone(line({ blocked: true, problems: ['InvalidEmail', 'InvalidPhone'] }))).toBe('bad')
    expect(lineTone(line({ problems: ['InvalidPhone'] }))).toBe('wait')
    expect(lineTone(line())).toBe('good')
    expect(lineTone(line({ unitExists: true, person: 'Known', linkExists: true }))).toBe('off')

    expect(lineStatus(line({ blocked: true, problems: ['InvalidEmail'] }))).toBe('Corrigir')
    expect(lineStatus(line({ problems: ['InvalidPhone'] }))).toBe('Conferir')
    expect(lineStatus(line())).toBe('Nova')
    expect(lineStatus(line({ unitExists: true, person: 'Known', linkExists: true }))).toBe('Já cadastrada')
  })
})

describe('roster summary', () => {
  it('counts each unit and each person once, however many lines name them', () => {
    const operator = { name: 'Temporada Sul', kind: 'Operator' as const, email: 'reservas@temporadasul.exemplo.test' }
    const summary = summarize([
      line({ number: '101', ...operator }),
      line({ number: '102', ...operator }),
      line({ number: '102', name: 'Caio Lima', email: 'caio@predio.exemplo.test', person: 'Known', unitExists: false }),
      line({ number: '103', unitExists: true, person: 'Known', linkExists: true, email: 'caio@predio.exemplo.test' }),
      line({ number: '104', name: '', email: '', person: 'None' }),
    ])

    expect(summary).toEqual({ units: 4, newUnits: 3, people: 2, newPeople: 1, links: 4, newLinks: 3, leftOut: 0, blocked: 0, doubts: 0 })
  })

  it('tells the same number in different parts or blocks apart', () => {
    const summary = summarize([line({ part: 'RESIDENCIAL' }), line({ part: 'COMERCIAL' }), line({ block: 'B' }), line()])

    expect(summary.units).toBe(4)
    expect(summary.people).toBe(1)
  })

  it('a repeated line adds no link, and a person without e-mail stays out', () => {
    const summary = summarize([
      line(),
      line({ problems: ['Repeated'] }),
      line({ number: '102', email: '', person: 'LeftOut', problems: ['NoEmail'] }),
      line({ number: '', person: 'None', blocked: true, problems: ['NumberRequired'] }),
      line({ number: '103', blocked: true, problems: ['InvalidEmail', 'InvalidPhone'], person: 'LeftOut' }),
    ])

    expect(summary).toEqual({ units: 3, newUnits: 3, people: 1, newPeople: 1, links: 1, newLinks: 1, leftOut: 1, blocked: 2, doubts: 2 })
  })

  it('an empty list counts nothing', () => {
    expect(summarize([])).toEqual({ units: 0, newUnits: 0, people: 0, newPeople: 0, links: 0, newLinks: 0, leftOut: 0, blocked: 0, doubts: 0 })
  })
})

describe('roster entries', () => {
  it('sends back what was read, without what the API said about it', () => {
    expect(toEntry(line({ note: 'duvida', unverified: true, problems: ['Unsure'] }))).toEqual({
      part: '', block: '', number: '101', name: 'Marina Dias', kind: 'Owner', email: 'marina@predio.exemplo.test', phone: '', note: 'duvida', unverified: true,
    })
  })

  it('a corrected line is trimmed and drops the doubts of the automatic reading', () => {
    expect(corrected({ part: ' Residencial ', block: ' a ', number: ' 101 ', name: '  Marina   Dias ', kind: '', email: ' marina@predio.exemplo.test ', phone: ' 51  99999 0000 ' })).toEqual({
      part: 'Residencial', block: 'a', number: '101', name: 'Marina Dias', kind: '', email: 'marina@predio.exemplo.test', phone: '51 99999 0000', note: '', unverified: false,
    })
  })
})

describe('roster template', () => {
  it('has the columns the import reads straight, two example lines, and opens in Excel with accents', async () => {
    const { rosterTemplate } = await import('../roster')
    const [header, first, second, rest] = rosterTemplate().split('\r\n')

    expect(header).toBe('\uFEFFUnidade;Bloco;Nome;Papel;E-mail;Celular')
    expect(first).toBe('101;;Maria Exemplo (apague esta linha);Proprietário;maria@exemplo.com;(51) 99999-0001')
    expect(second).toBe('102;;Temporada Exemplo (apague esta linha);Operador de temporada;reservas@exemplo.com;(51) 99999-0002')
    expect(rest).toBe('')
  })
})
