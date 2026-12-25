import { describe, expect, it } from 'vitest'
import type { ChatMessage } from '../../../api/types'
import { resultsByMessage } from './results'

let next = 0
const said = (fromPerson: boolean, extra: Partial<ChatMessage> = {}): ChatMessage => ({ id: `m${++next}`, fromPerson, text: 'x', files: 0, at: '2026-12-20T12:00:00Z', ...extra })

describe('the result of each ask in a conversation', () => {
  it('goes under what the assistant said back to the message that ended the ask', () => {
    const [ask, answer] = [said(true, { outcome: 'Answered' }), said(false)]

    expect([...resultsByMessage([ask, answer])]).toEqual([[answer.id, { outcome: 'Answered', request: null }]])
  })

  it('an ask of several messages has one result, under the end of it', () => {
    const talk = [said(true), said(false), said(true, { outcome: 'Answered' }), said(false)]

    expect([...resultsByMessage(talk).keys()]).toEqual([talk[3]!.id])
  })

  it('goes under the last of several things the assistant said, such as a text and then a photo', () => {
    const talk = [said(true, { outcome: 'Answered' }), said(false), said(false, { fileName: 'salao.jpg' }), said(true)]

    expect([...resultsByMessage(talk).keys()]).toEqual([talk[2]!.id])
  })

  it('stays under the message of the person when the assistant said nothing back', () => {
    const talk = [said(true, { outcome: 'NoAnswer' }), said(true, { outcome: 'Answered' }), said(false)]

    expect([...resultsByMessage(talk)]).toEqual([
      [talk[0]!.id, { outcome: 'NoAnswer', request: null }],
      [talk[2]!.id, { outcome: 'Answered', request: null }],
    ])
  })

  it('names the request only when the message recorded which one it opened and the request still has a number', () => {
    const talk = [
      said(true, { outcome: 'RequestOpened', requestId: 't1', requestNumber: 1038 }), said(false),
      said(true, { outcome: 'RequestOpened', requestId: null, requestNumber: null }), said(false),
      said(true, { outcome: 'RequestOpened', requestId: 't3', requestNumber: null }), said(false),
      // A number never comes with another result, and is not shown if it does.
      said(true, { outcome: 'Answered', requestId: 't4', requestNumber: 7 }), said(false),
    ]

    expect([...resultsByMessage(talk).values()]).toEqual([
      { outcome: 'RequestOpened', request: { id: 't1', number: 1038 } },
      { outcome: 'RequestOpened', request: null },
      { outcome: 'RequestOpened', request: null },
      { outcome: 'Answered', request: null },
    ])
  })

  it('a message of the assistant never ends an ask, and a conversation without results has none', () => {
    expect(resultsByMessage([said(true), said(false, { outcome: 'Answered' })]).size).toBe(0)
    expect(resultsByMessage([]).size).toBe(0)
  })
})
