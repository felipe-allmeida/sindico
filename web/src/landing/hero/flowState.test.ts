import { describe, expect, it } from 'vitest'
import { heroMessages } from '../content'
import { beat, flowLayout, flowState, messagesAt, slotsFor, wrap } from './flowState'

const { boxTop, headHeight, rowHeight, rows } = flowLayout
const width = 460
const looseWidth = 260
/** Message number 10 at so many seconds after it joined the list; negative while it is still loose. */
const at = (age: number, drawing = width) => flowState({ order: 10, clock: 10 * beat + age, width: drawing, spare: 100, looseWidth })
const rowTop = (row: number) => boxTop + headHeight + row * rowHeight

describe('messages of the opening', () => {
  it('waits loose above the list, tilted, with no status', () => {
    const state = at(-3)

    expect(state.joined).toBe(0)
    expect(state.opacity).toBe(1)
    expect(state.width).toBe(looseWidth)
    expect(state.y).toBeLessThan(boxTop)
    expect(state.tilt).not.toBe(0)
    expect(state.status).toBe(0)
  })

  it('joins the list as its first row, straight and as wide as the list', () => {
    const state = at(0)

    expect(state.joined).toBe(1)
    expect(state).toMatchObject({ x: 0, width, height: rowHeight, clipped: 0 })
    expect(state.tilt).toBeCloseTo(0)
    expect(state.y).toBeCloseTo(rowTop(0))
  })

  it('goes one row down for each message that joins after it, and leaves past the last row', () => {
    for (let row = 0; row < rows; row++) expect(at(row * beat).y).toBeCloseTo(rowTop(row))
    expect(at((rows - 1) * beat).opacity).toBe(1)
    expect(at(rows * beat).opacity).toBe(0)
  })

  it('shows its status once it is a row, and what became of it a while later', () => {
    expect(at(1)).toMatchObject({ status: 1, settled: 0 })
    expect(at(3 * beat)).toMatchObject({ status: 1, settled: 1 })
  })

  it('never draws the same message of the page twice at once, nor lets it jump while it can be seen', () => {
    const onPage = heroMessages().length * 2
    for (let clock = 0; clock < 60; clock += 0.7) {
      const drawn = messagesAt(clock).map((order) => wrap(order, onPage))
      expect(new Set(drawn).size).toBe(drawn.length)
      // The ones just out of the drawn messages, on both sides, cannot be seen.
      const orders = messagesAt(clock)
      for (const order of [orders[0]! - 1, orders.at(-1)! + 1]) {
        expect(flowState({ order, clock, width, spare: 100, looseWidth }).opacity).toBe(0)
      }
    }
  })

  it('has fewer places for loose messages in a narrow drawing', () => {
    expect(slotsFor(340).length).toBeLessThan(slotsFor(460).length)
    const { x } = at(-3, 340)
    expect(x).toBeGreaterThan(-25)
    expect(x + looseWidth).toBeLessThan(340 + 100 + 25)
  })
})
