import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { maxRange, parseUnitNumbers } from '../units'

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
