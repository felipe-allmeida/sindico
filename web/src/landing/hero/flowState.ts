/**
 * Where each message of the opening is at a moment: loose above the list, then straight and in line inside it.
 * @remarks Only numbers: ConversationFlow draws the messages and startConversationFlow moves them.
 */

/** Seconds between one message joining the list and the next. */
export const beat = 2.8

/** The sizes of the drawing, in pixels: where the box of the list starts, its head, a row and how many rows show. */
export const flowLayout = { boxTop: 176, headHeight: 53, rowHeight: 64, rows: 5, looseHeight: 44 } as const

/** A place where a message waits: the share of the free width, the top in pixels and the tilt in degrees. */
type Slot = readonly [x: number, y: number, tilt: number]
const wideSlots: readonly Slot[] = [[0.2, 0, -8], [0.88, -6, 7], [0.06, 62, 6], [0.74, 54, -6], [0.3, 118, -5], [1, 112, 8]]
const narrowSlots: readonly Slot[] = [[0.1, -4, -5], [1, 40, 5], [0, 84, 4], [1, 124, -4]]
const narrowBelow = 440

/** The places where messages wait in a drawing of the given width. */
export function slotsFor(width: number): readonly Slot[] {
  return width < narrowBelow ? narrowSlots : wideSlots
}

/** From 0 to 1 between two edges, slow at both ends. */
export function smoothstep(from: number, to: number, value: number): number {
  const x = Math.min(1, Math.max(0, (value - from) / (to - from)))
  return x * x * (3 - 2 * x)
}

/** The messages worth drawing at a moment, by their order. They are 14, so the page needs at least as many elements to reuse. */
export function messagesAt(clock: number): number[] {
  const first = Math.floor(clock / beat) - 6
  return Array.from({ length: 14 }, (_, offset) => first + offset)
}

/** The place in a list of `length` of a position that may be negative. */
export function wrap(position: number, length: number): number {
  return ((position % length) + length) % length
}

export type FlowInput = {
  /** The order of the message; it joins the list at `order * beat` seconds. */
  order: number
  clock: number
  /** The width of the drawing and the room at its right that a loose message may take. */
  width: number
  spare: number
  /** The width of the message while it is loose. */
  looseWidth: number
}

export type FlowState = {
  x: number
  y: number
  tilt: number
  width: number
  height: number
  opacity: number
  /** From 0, loose, to 1, a row of the list. */
  joined: number
  /** How much of the row is under the end of the list, in pixels. */
  clipped: number
  /** From 0 to 1, how much its first state shows, and the state it changes to later. */
  status: number
  settled: number
}

/** Where a message is, and how much of it shows. */
export function flowState({ order, clock, width, spare, looseWidth }: FlowInput): FlowState {
  const { boxTop, headHeight, rowHeight, rows, looseHeight } = flowLayout
  const slots = slotsFor(width)
  const age = clock - order * beat
  const joined = smoothstep(-1.15, 0, age)
  const loose = 1 - joined

  // Each later message pushes the row one place down; past the last row it leaves.
  let row = 0
  for (let next = 1; next <= rows + 1; next++) row += smoothstep(-0.8, -0.05, age - next * beat)

  const [slotX, slotY, slotTilt] = slots[wrap(order, slots.length)]!
  const looseX = Math.min(Math.max(slotX * width - looseWidth / 2, -10), width + spare - looseWidth) + Math.sin(clock * 0.55 + order * 2) * 9
  const looseY = slotY + Math.cos(clock * 0.7 + order * 1.3) * 7
  const born = smoothstep(-slots.length * beat + 0.5, -slots.length * beat + 1.5, age)

  return {
    x: looseX * loose,
    y: looseY * loose + (boxTop + headHeight + row * rowHeight) * joined - Math.sin(joined * Math.PI) * 18 - (1 - born) * 26,
    tilt: (slotTilt + Math.sin(clock * 0.5 + order) * 2) * loose,
    width: looseWidth + (width - looseWidth) * joined * joined,
    height: looseHeight + (rowHeight - looseHeight) * joined,
    opacity: born * (1 - smoothstep(rows - 1, rows - 0.45, row)),
    joined,
    clipped: joined >= 1 ? Math.max(0, (row - rows + 1) * rowHeight + 2) : 0,
    status: smoothstep(0.15, 0.55, age),
    settled: smoothstep(2.3 * beat, 2.3 * beat + 0.4, age),
  }
}
