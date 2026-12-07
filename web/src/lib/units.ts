/** The most units a single range such as "101-104" may create, so that a typo does not create thousands. */
export const maxRange = 200

/**
 * Reads what the person typed into the list of unit numbers.
 * Numbers are separated by commas, semicolons or line breaks; "101-104" means 101, 102, 103 and 104.
 * Anything that is not a range of whole numbers is kept as typed, such as "LOJA 1" or "101A".
 */
export function parseUnitNumbers(text: string): string[] {
  const numbers: string[] = []
  for (const piece of text.split(/[,;\n]/).map((p) => p.trim().replace(/\s+/g, ' ')).filter(Boolean)) {
    const range = /^(\d{1,9})\s*-\s*(\d{1,9})$/.exec(piece)
    const from = range ? Number(range[1]) : 0
    const to = range ? Number(range[2]) : 0
    if (range && to >= from && to - from < maxRange) {
      for (let n = from; n <= to; n++) numbers.push(String(n))
    } else {
      numbers.push(piece.toUpperCase())
    }
  }
  return [...new Set(numbers)]
}
