import type { Motion } from './startMotion'
import { flowState, messagesAt, smoothstep, wrap } from './flowState'

/** The moment the drawing starts at, with the list already full. */
const startClock = 30
/** The room of a row taken by the unit at its left and the margin at its right, in pixels. */
const rowMargins = 78
const looseMargins = 30

type Message = { element: HTMLElement; back: HTMLElement; unit: HTMLElement; name: HTMLElement; text: HTMLElement; status: HTMLElement; settled: HTMLElement | null; looseWidth: number }

/** Moves the messages of the opening from loose bubbles to rows of the list, and returns what stops it. */
export function startConversationFlow(flow: HTMLElement, motion: Motion): () => void {
  const part = (element: HTMLElement, name: string) => element.querySelector<HTMLElement>(`[data-part="${name}"]`)
  const messages: Message[] = Array.from(flow.querySelectorAll<HTMLElement>('[data-flow-message]'), (element) => ({
    element, back: part(element, 'back')!, unit: part(element, 'unit')!, name: part(element, 'name')!, text: part(element, 'text')!,
    status: part(element, 'status')!, settled: part(element, 'settled'), looseWidth: 0,
  }))
  if (messages.length === 0) return () => {}

  let clock = startClock
  let last = 0
  let frame = 0
  let visible = true
  let width = 0
  let spare = 0

  function measure(): void {
    width = flow.clientWidth
    spare = Math.max(6, Math.min(130, document.documentElement.clientWidth - flow.getBoundingClientRect().right - 16))
    for (const message of messages) {
      message.text.style.maxWidth = 'none'
      message.looseWidth = Math.min(message.text.scrollWidth + looseMargins, width * 0.92)
      message.text.style.maxWidth = `${width - rowMargins}px`
    }
  }

  function draw(): void {
    if (width === 0) return
    for (const order of messagesAt(clock)) {
      const message = messages[wrap(order, messages.length)]!
      const { element, back, unit, name, text, status, settled } = message
      const state = flowState({ order, clock, width, spare, looseWidth: message.looseWidth })
      const { joined } = state
      const loose = 1 - joined
      element.style.transform = `translate(${state.x}px, ${state.y}px) rotate(${state.tilt}deg)`
      element.style.width = `${state.width}px`
      element.style.height = `${state.height}px`
      element.style.opacity = String(state.opacity)
      element.style.clipPath = joined >= 1 ? `inset(0 0 ${state.clipped}px 0)` : 'none'
      element.style.zIndex = joined >= 1 ? '2' : joined > 0 ? '9' : '3'
      element.toggleAttribute('data-joined', joined >= 1)
      back.style.opacity = String(joined >= 1 ? 0 : 1)
      back.style.setProperty('--loose', `${loose * 100}%`)
      text.style.transform = `translate(${15 + 47 * joined}px, ${12 + 22 * joined}px)`
      // The unit and its name only show when the message is almost a row.
      const details = smoothstep(0.62, 1, joined)
      unit.style.opacity = String(details)
      name.style.opacity = String(details)
      unit.style.transform = `scale(${0.6 + 0.4 * details})`
      const changed = settled ? state.settled : 0
      status.style.opacity = String(state.status * (1 - changed))
      if (settled) settled.style.opacity = String(changed)
    }
  }

  function tick(now: number): void {
    clock += Math.min(0.05, (now - last) / 1000)
    last = now
    draw()
    frame = requestAnimationFrame(tick)
  }

  function follow(): void {
    cancelAnimationFrame(frame)
    if (!visible || !motion.moving()) return
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }

  const resized = new ResizeObserver(() => { measure(); draw() })
  const seen = new IntersectionObserver(([entry]) => { visible = entry?.isIntersecting ?? true; follow() })
  measure()
  draw()
  flow.toggleAttribute('data-flow-ready', true)
  resized.observe(flow)
  seen.observe(flow)
  const forget = motion.follow(follow)
  // The fonts change the width of each message, so it is measured again once they arrive.
  void document.fonts?.ready.then(() => { measure(); draw() })
  follow()
  return () => {
    cancelAnimationFrame(frame)
    resized.disconnect()
    seen.disconnect()
    forget()
  }
}
