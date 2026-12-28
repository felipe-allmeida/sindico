import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { blockLabel, blockWordLabel, blockWordPlural, groupLabel, mapLines, maxRange, parseUnitNumbers, unitState, unitsAddress } from './units'

describe('unit numbers', () => {
  it('reads commas, semicolons and line breaks', () => {
    expect(parseUnitNumbers('101, 102;103\n104')).toEqual(['101', '102', '103', '104'])
  })

  it('expands a range of whole numbers, ends included', () => {
    expect(parseUnitNumbers('101-104, 201 - 202')).toEqual(['101', '102', '103', '104', '201', '202'])
    expect(parseUnitNumbers('7-7')).toEqual(['7'])
  })

  it('keeps what is not a range as typed, in upper case and single spaces', () => {
    expect(parseUnitNumbers('loja  1, 101a, 104-101, a-b')).toEqual(['LOJA 1', '101A', '104-101', 'A-B'])
  })

  it('does not expand a range larger than the limit', () => {
    expect(parseUnitNumbers(`1-${maxRange}`)).toHaveLength(maxRange)
    expect(parseUnitNumbers(`1-${maxRange + 1}`)).toEqual([`1-${maxRange + 1}`])
  })

  it('drops repeats and empty pieces', () => {
    expect(parseUnitNumbers(' 101,,101, 100-102 ,')).toEqual(['101', '100', '102'])
    expect(parseUnitNumbers('  ,; \n')).toEqual([])
  })

  it('for any text, gives trimmed, non-empty, distinct numbers', () => {
    fc.assert(
      fc.property(fc.string(), (text) => {
        const numbers = parseUnitNumbers(text)
        return numbers.every((n) => n.length > 0 && n === n.trim() && !/[,;\n]/.test(n)) && new Set(numbers).size === numbers.length
      }),
    )
  })

  it('for any range inside the limit, gives every number from start to end', () => {
    fc.assert(
      fc.property(fc.nat(100_000), fc.nat(maxRange - 1), (from, size) => {
        const numbers = parseUnitNumbers(`${from}-${from + size}`)
        return numbers.length === size + 1 && numbers[0] === String(from) && numbers[size] === String(from + size)
      }),
    )
  })

  it('reading the result again changes nothing', () => {
    fc.assert(
      fc.property(fc.array(fc.stringMatching(/^[a-z0-9 ]{1,6}$/)), (pieces) => {
        const once = parseUnitNumbers(pieces.join(','))
        return JSON.stringify(parseUnitNumbers(once.join(','))) === JSON.stringify(once)
      }),
    )
  })
})

describe('the map of a tower', () => {
  const unit = (number: string, group: string, people = 1, missingPhone = false) => ({ id: number, number, group, people, missingPhone })

  it('names a line by its floor, by its fifty numbers, or as the ones with no pattern', () => {
    expect(groupLabel('f1')).toBe('1º andar')
    expect(groupLabel('f10')).toBe('10º andar')
    expect(groupLabel('r0')).toBe('1 a 50')
    expect(groupLabel('r3')).toBe('151 a 200')
    expect(groupLabel('')).toBe('Outras')
  })

  it('keeps the lines in the order the units come, with the ones of no pattern last', () => {
    const lines = mapLines([unit('COB 1', ''), unit('101', 'f1'), unit('201', 'f2'), unit('102', 'f1')])
    expect(lines.map((line) => [line.group, line.units.map((u) => u.number)])).toEqual([['f1', ['101', '102']], ['f2', ['201']], ['', ['COB 1']]])
  })

  it('says what a unit lacks without naming anyone', () => {
    expect(unitState(unit('101', 'f1', 0))).toBe('Sem ninguém')
    expect(unitState(unit('101', 'f1', 1))).toBe('1 pessoa')
    expect(unitState(unit('101', 'f1', 2, true))).toBe('2 pessoas · Falta telefone')
  })

  it('calls a tower as the building does', () => {
    expect(blockLabel('Tower', 'A')).toBe('Torre A')
    expect(blockLabel('Block', '2')).toBe('Bloco 2')
    expect(blockLabel('Tower', '')).toBe('Sem torre')
    expect(blockLabel('Block', '')).toBe('Sem bloco')
    expect([blockWordLabel('Tower'), blockWordPlural('Tower'), blockWordLabel('Block'), blockWordPlural('Block')]).toEqual(['Torre', 'Torres', 'Bloco', 'Blocos'])
  })

  it('writes the address of the list open on a condo and a tower', () => {
    expect(unitsAddress('', '')).toBe('/units')
    expect(unitsAddress('RESIDENCIAL', '')).toBe('/units?part=RESIDENCIAL')
    expect(unitsAddress('RESIDENCIAL', 'A')).toBe('/units?part=RESIDENCIAL&block=A')
    expect(unitsAddress('', '10')).toBe('/units?block=10')
  })
})
