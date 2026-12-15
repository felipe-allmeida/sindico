import { describe, expect, it } from 'vitest'
import { ago } from './ago'

// 15:00 in Brasília.
const now = new Date('2026-12-14T18:00:00Z')

describe('ago', () => {
  it.each([
    ['2026-12-14T17:59:30Z', 'agora'],
    ['2026-12-14T17:59:00Z', 'há 1 minuto'],
    ['2026-12-14T17:15:00Z', 'há 45 minutos'],
    ['2026-12-14T17:00:00Z', 'há 1 hora'],
    ['2026-12-14T03:30:00Z', 'há 14 horas'],
    ['2026-12-14T02:30:00Z', 'ontem'],
    ['2026-12-12T18:00:00Z', 'há 2 dias'],
    ['2026-11-15T18:00:00Z', 'há 29 dias'],
    ['2026-11-01T18:00:00Z', '01/11'],
    ['2025-12-01T18:00:00Z', '01/12/2025'],
  ])('says %s in words', (instant, words) => {
    expect(ago(instant, now)).toBe(words)
  })
})
